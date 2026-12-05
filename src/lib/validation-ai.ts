import { FUNCION_TITULOS } from '../config/funciones';
import type { AIProviderConfig } from './ai-providers';

/** Casos en los que la IA aporta valor: nunca se llama sin pedido explícito. */
export type ValidationAIKind = 'unknown_function' | 'spelling' | 'kinship';

export interface ValidationAIRequest {
  kind: ValidationAIKind;
  /** Nombre tal como está guardado. */
  name: string;
  relationship: string;
  role?: string;
  /** Explicación de la incidencia, para dar contexto a la IA. */
  message?: string;
  /** Nombres ya presentes en el proyecto (ayuda a detectar variantes). */
  projectNames?: string[];
}

export interface ValidationAIProposal {
  name?: string;
  relationship?: string;
  role?: string;
}

export interface ValidationAISuggestion {
  /** Texto para mostrar al usuario. Nunca se aplica solo. */
  suggestion: string;
  confidence: 'low' | 'medium' | 'high';
  rationale?: string;
  /** Cambio propuesto; la interfaz lo aplica únicamente con aprobación. */
  proposed?: ValidationAIProposal;
}

const KIND_INSTRUCTION: Record<ValidationAIKind, string> = {
  unknown_function:
    'La función del crédito no está en el catálogo. Propón la función conocida más parecida o confirma que parece una función personalizada válida.',
  spelling:
    'Dos nombres se parecen y podrían ser la misma persona escrita distinto, o hay una letra repetida sospechosa. Propón la corrección ortográfica más probable.',
  kinship:
    'El parentesco o el título (padrino/madrina, papá/mamá) podría ser inconsistente. Propón el título correcto solo si hay evidencia clara; si no, dilo.',
};

const FUNCIONES_CONOCIDAS = Object.values(FUNCION_TITULOS).join(', ');

export function buildValidationPrompt(request: ValidationAIRequest): string {
  const nombres = (request.projectNames ?? []).filter(Boolean).slice(0, 60);

  return `Eres un asistente que revisa créditos de videos de XV y bodas. Tu tarea es SUGERIR, nunca aplicar cambios.

CASO: ${KIND_INSTRUCTION[request.kind]}

DATOS DEL CRÉDITO:
- Nombre: "${request.name}"
- Categoría/parentesco: "${request.relationship}"
- Función guardada: "${request.role ?? '(ninguna)'}"
- Incidencia detectada: "${request.message ?? '(sin detalle)'}"
${nombres.length > 0 ? `- Otros nombres del proyecto: ${nombres.map((n) => `"${n}"`).join(', ')}` : ''}
${request.kind === 'unknown_function' ? `- Funciones conocidas: ${FUNCIONES_CONOCIDAS}` : ''}

REGLAS ESTRICTAS:
- No inventes nombres ni personas. No agregues ni elimines personas.
- Conserva los acentos y la forma de escribir del nombre.
- No presentes una suposición como dato confirmado. Si no estás seguro, usa confidence "low".
- La sugerencia es solo una propuesta: el usuario decide si la aplica.
- No cambies parentescos de forma arbitraria; solo si hay evidencia en los datos.

Responde SOLO con un objeto JSON válido, sin markdown ni texto extra:
{"suggestion": "texto breve para el usuario", "confidence": "low|medium|high", "rationale": "por qué", "proposed": {"name": "...", "relationship": "...", "role": "..."}}
Omite las claves de "proposed" que no correspondan. No propongas cambios de nombre si no estás corrigiendo una grafía.`;
}

function contarEntradas(name: string): number {
  return name.split(/\s*,\s*/).filter((part) => part.trim()).length;
}

function extraerObjeto(raw: string): Record<string, unknown> | null {
  const candidates = [raw.trim()];

  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) candidates.push(fence[1].trim());

  const object = raw.match(/\{[\s\S]*\}/);
  if (object) candidates.push(object[0]);

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // siguiente candidato
    }
  }
  return null;
}

function normalizarConfianza(value: unknown): ValidationAISuggestion['confidence'] {
  const text = String(value ?? '').toLowerCase();
  if (text === 'high' || text === 'alta') return 'high';
  if (text === 'medium' || text === 'media') return 'medium';
  return 'low';
}

function limpiarPropuesta(
  kind: ValidationAIKind,
  proposed: unknown,
  request: ValidationAIRequest,
): ValidationAIProposal | undefined {
  if (!proposed || typeof proposed !== 'object' || Array.isArray(proposed)) return undefined;
  const source = proposed as Record<string, unknown>;

  const result: ValidationAIProposal = {};
  if (typeof source.name === 'string' && source.name.trim()) {
    const name = source.name.trim();
    // Nunca permitir que la IA agregue o quite personas del crédito.
    if (contarEntradas(name) === contarEntradas(request.name)) result.name = name;
  }
  if (typeof source.relationship === 'string' && source.relationship.trim()) {
    result.relationship = source.relationship.trim();
  }
  if (typeof source.role === 'string' && source.role.trim()) {
    result.role = source.role.trim();
  }

  if (!result.name && !result.relationship && !result.role) return undefined;
  // Para ortografía solo tiene sentido una corrección de nombre.
  if (kind === 'spelling' && !result.name) return undefined;
  return result;
}

export function parseValidationResponse(
  kind: ValidationAIKind,
  raw: string,
  request: ValidationAIRequest,
): ValidationAISuggestion {
  const parsed = extraerObjeto(raw);
  if (!parsed) {
    return {
      suggestion: raw.trim() || 'La IA no devolvió una sugerencia legible.',
      confidence: 'low',
    };
  }

  const suggestion =
    typeof parsed.suggestion === 'string' && parsed.suggestion.trim()
      ? parsed.suggestion.trim()
      : 'La IA no propuso una corrección concreta.';

  return {
    suggestion,
    confidence: normalizarConfianza(parsed.confidence),
    rationale:
      typeof parsed.rationale === 'string' && parsed.rationale.trim()
        ? parsed.rationale.trim()
        : undefined,
    proposed: limpiarPropuesta(kind, parsed.proposed, request),
  };
}

const RENDER_SERVER = 'http://localhost:3001';

/**
 * Pide una sugerencia puntual al servidor local (que habla con el proveedor de
 * IA configurado). No se llama automáticamente: solo cuando el usuario lo pide.
 */
export async function requestValidationSuggestion(
  request: ValidationAIRequest,
  config: AIProviderConfig,
): Promise<ValidationAISuggestion> {
  const res = await fetch(`${RENDER_SERVER}/api/ai-validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ request, ai: config }),
  });
  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      detail = body.error || '';
    } catch {
      // ignore
    }
    throw new Error(`IA error: ${res.status}${detail ? ` - ${detail}` : ''}`);
  }
  const data = (await res.json()) as Partial<ValidationAISuggestion>;
  return {
    suggestion:
      typeof data.suggestion === 'string' && data.suggestion.trim()
        ? data.suggestion
        : 'La IA no devolvió una sugerencia legible.',
    confidence: normalizarConfianza(data.confidence),
    rationale: typeof data.rationale === 'string' ? data.rationale : undefined,
    proposed: limpiarPropuesta(request.kind, data.proposed, request),
  };
}
