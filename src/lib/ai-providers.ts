import type { Gender } from '../data/schema';
import { generoDeRelacion, normalizarGenero } from './gender';

export type AIProvider = 'ollama' | 'groq' | 'gemini' | 'openai' | 'claude' | 'deepseek';

export interface AIProviderConfig {
  provider: AIProvider;
  apiKey?: string;
  model?: string;
  baseUrl?: string;
}

export interface ParsedCredit {
  name: string;
  relationship: string;
  template: 'xv-rose-gold' | 'wedding-classic';
  duration: number;
  role?: string;
  /** Género individual (IA o JSON). Si falta, la agrupación intenta inferirlo. */
  gender?: Gender;
  /** Género declarado por una cabecera singular ("Madre", "Padrino"...). */
  declaredGender?: Gender;
  hasSurname?: boolean;
}

export interface ParseResult {
  credits: ParsedCredit[];
  raw?: string;
}

const DEFAULT_MODELS: Record<AIProvider, string> = {
  ollama: 'gemma3:12b',
  groq: 'llama-3.1-8b-instant',
  gemini: 'gemini-1.5-flash-latest',
  openai: 'gpt-4o-mini',
  claude: 'claude-3-haiku-20240307',
  deepseek: 'deepseek-chat',
};

const DEFAULT_BASE_URLS: Record<AIProvider, string> = {
  ollama: 'http://localhost:11434',
  groq: 'https://api.groq.com/openai/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  openai: 'https://api.openai.com/v1',
  claude: 'https://api.anthropic.com/v1',
  deepseek: 'https://api.deepseek.com/v1',
};

/**
 * Prompt con las reglas de David para categorización de créditos XV/Boda.
 */
function buildPrompt(paragraph: string, eventType: 'xv' | 'wedding'): string {
  return `Eres un asistente que extrae datos de créditos para videos de bodas y quinceañeras.

REGLAS DE CATEGORIZACIÓN (XV / BODA):

1. PADRES: cada papá/mamá/padre/madre va en SU PROPIA entrada (una persona por
   entrada). No los unas tú: el sistema empareja papá+mamá por orden.
   - Si el texto dice "Papá/Mamá/Padre/Madre" por separado, usa exactamente esa
     relationship ("Padre" o "Madre") y su gender; así el sistema forma la pareja.
   - Si la cabecera es genérica ("Padres"), usa relationship "Padres" y no
     emparejes: cada nombre queda como entrada individual.
   - Si el texto ya los trae juntos ("Juan y María"), conserva esa entrada
     conjunta tal cual, sin separarla.
2. ABUELOS: una entrada por persona, relationship "Abuelos".
3. CHAMBELANES / DAMAS / CORTE DE HONOR: una entrada por persona (o por pareja
   explícita "A y B" / "A & B"), relationship con la categoría del texto.
4. PADRINOS/MADRINAS SIN FUNCIÓN: una entrada por persona, relationship
   "Padrinos" (o "Madrinas" si el texto dice solo madrinas), sin role.
5. PADRINOS/MADRINAS CON FUNCIÓN (corona, regalo sorpresa, anillos, arras,
   biblia, velas, cojín, lazo, ramo, tocado, brindis, pastel, recuerdos,
   velación, esclava, aretes, cadena, juguete, rosario, misa, rosa, vestido,
   cámara...): una entrada por persona, relationship "Padrinos" (o "Padrino"/
   "Madrina" si el texto lo dice) y role con la función en minúsculas y sin
   acentos (ej. "corona", "regalo sorpresa", "anillos", "biblia").

GÉNERO (obligatorio si es inequívoco):
- gender: "male" o "female". Usa el término explícito del texto
  (padrino/madre/papá = male; madrina/mamá = female) y, si no lo hay, el nombre
  de la persona. Si no puedes asegurarlo, usa "unknown". Nunca cambies el nombre
  ni inventes datos.

NOMBRES:
- Conserva el nombre exactamente como aparece (acentos incluidos).
- No descartes ningún nombre. No separes nombres compuestos ("María José").
- No inventes personas que no estén en el texto.

Campos por cada entrada:
- name: nombre de la persona o pareja explícita
- relationship: categoría (Padres, Abuelos, Chambelanes, Damas de Honor, Corte de Honor, Padrinos, etc.)
- role: función específica, solo si aplica
- gender: "male" | "female" | "unknown"
- template: "${eventType === 'xv' ? 'xv-rose-gold' : 'wedding-classic'}"
- duration: segundos (número entero entre 4 y 8)

Texto a procesar: "${paragraph}"

Responde SOLO con un array JSON válido, sin texto adicional, sin markdown:
[{"name":"...", "relationship":"...", "role":"...", "gender":"female", "template":"...", "duration":5}, ...]`;
}

function parseRawResponse(raw: string): ParsedCredit[] {
  let parsed: any;

  try {
    parsed = JSON.parse(raw);
  } catch {
    const arrMatch = raw.match(/\[[\s\S]*\]/);
    if (arrMatch) {
      try {
        parsed = JSON.parse(arrMatch[0]);
      } catch {
        parsed = null;
      }
    } else {
      const objMatches = raw.match(/\{[^{}]*\}/g);
      if (objMatches && objMatches.length > 0) {
        parsed = objMatches.map((m: string) => {
          try { return JSON.parse(m); } catch { return null; }
        }).filter(Boolean);
      } else {
        parsed = null;
      }
    }
  }

  let arr: any[];
  if (Array.isArray(parsed)) {
    arr = parsed;
  } else if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const innerArr = Object.values(parsed).find((v) => Array.isArray(v));
    if (innerArr) {
      arr = innerArr;
    } else {
      arr = [parsed];
    }
  } else {
    throw new Error('No se pudieron extraer créditos de la respuesta de IA');
  }

  return arr.map((p: any) => {
    const relationship = String(p.relationship ?? '');
    const role = p.role === undefined || p.role === null || p.role === '' ? undefined : String(p.role);
    return {
      name: String(p.name ?? ''),
      relationship,
      role,
      gender: normalizarGenero(p.gender),
      declaredGender: generoDeRelacion(relationship),
      template: (p.template === 'wedding-classic' ? 'wedding-classic' : 'xv-rose-gold') as 'xv-rose-gold' | 'wedding-classic',
      duration: Math.max(4, Math.min(8, Number(p.duration) || 5)),
    };
  });
}

export async function parseWithAI(
  paragraph: string,
  eventType: 'xv' | 'wedding',
  config: AIProviderConfig
): Promise<ParseResult> {
  const provider = config.provider ?? 'ollama';
  const model = config.model ?? DEFAULT_MODELS[provider];
  const baseUrl = config.baseUrl ?? DEFAULT_BASE_URLS[provider];
  const prompt = buildPrompt(paragraph, eventType);

  switch (provider) {
    case 'ollama':
      return parseOllama(prompt, model, baseUrl);
    case 'groq':
      return parseGroq(prompt, model, config.apiKey ?? '', baseUrl);
    case 'openai':
      return parseOpenAI(prompt, model, config.apiKey ?? '', baseUrl);
    case 'gemini':
      return parseGemini(prompt, model, config.apiKey ?? '', baseUrl);
    case 'claude':
      return parseClaude(prompt, model, config.apiKey ?? '', baseUrl);
    case 'deepseek':
      return parseDeepseek(prompt, model, config.apiKey ?? '', baseUrl);
    default:
      return parseOllama(prompt, model, baseUrl);
  }
}

async function parseOllama(prompt: string, model: string, baseUrl: string): Promise<ParseResult> {
  const response = await fetch(`${baseUrl}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, prompt, stream: false, format: 'json' }),
  });
  if (!response.ok) throw new Error(`Ollama error: ${response.status}`);
  const data = await response.json();
  const raw = data.response ?? '';
  const credits = parseRawResponse(raw);
  return { credits, raw };
}

async function parseGroq(prompt: string, model: string, apiKey: string, baseUrl: string): Promise<ParseResult> {
  if (!apiKey) throw new Error('Groq requiere API key');
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
      response_format: { type: 'json_object' },
    }),
  });
  if (!response.ok) throw new Error(`Groq error: ${response.status}`);
  const data = await response.json();
  const raw = data.choices?.[0]?.message?.content ?? '';
  const credits = parseRawResponse(raw);
  return { credits, raw };
}

async function parseOpenAI(prompt: string, model: string, apiKey: string, baseUrl: string): Promise<ParseResult> {
  if (!apiKey) throw new Error('OpenAI requiere API key');
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
      response_format: { type: 'json_object' },
    }),
  });
  if (!response.ok) throw new Error(`OpenAI error: ${response.status}`);
  const data = await response.json();
  const raw = data.choices?.[0]?.message?.content ?? '';
  const credits = parseRawResponse(raw);
  return { credits, raw };
}

async function parseGemini(prompt: string, model: string, apiKey: string, baseUrl: string): Promise<ParseResult> {
  if (!apiKey) throw new Error('Gemini requiere API key');
  const response = await fetch(`${baseUrl}/models/${model}:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.1 },
    }),
  });
  if (!response.ok) throw new Error(`Gemini error: ${response.status}`);
  const data = await response.json();
  const raw = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  const credits = parseRawResponse(raw);
  return { credits, raw };
}

async function parseClaude(prompt: string, model: string, apiKey: string, baseUrl: string): Promise<ParseResult> {
  if (!apiKey) throw new Error('Claude requiere API key');
  const response = await fetch(`${baseUrl}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 1000,
      temperature: 0.1,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!response.ok) throw new Error(`Claude error: ${response.status}`);
  const data = await response.json();
  const raw = data.content?.[0]?.text ?? '';
  const credits = parseRawResponse(raw);
  return { credits, raw };
}

async function parseDeepseek(prompt: string, model: string, apiKey: string, baseUrl: string): Promise<ParseResult> {
  if (!apiKey) throw new Error('DeepSeek requiere API key');
  return parseOpenAI(prompt, model, apiKey, baseUrl);
}

export const PROVIDER_LABELS: Record<AIProvider, string> = {
  ollama: 'Ollama (local)',
  groq: 'Groq',
  gemini: 'Google Gemini',
  openai: 'OpenAI',
  claude: 'Anthropic Claude',
  deepseek: 'DeepSeek',
};

export const PROVIDER_REQUIRES_KEY: Record<AIProvider, boolean> = {
  ollama: false,
  groq: true,
  gemini: true,
  openai: true,
  claude: true,
  deepseek: true,
};
