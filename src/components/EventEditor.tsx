import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Event, Credit } from '../data/schema';
import { newCredit, eventSlug } from '../data/schema';
import { defaultTemplateForEventType } from '../templates/registry';
import { saveEvent } from '../data/storage';
import { DEFAULT_TEXT_COLOR, TEMPLATE_DEFAULT_TEXT_COLOR } from '../data/colors';
import {
  DEFAULT_NAME_FONT_FAMILY,
  DEFAULT_RELATIONSHIP_FONT_FAMILY,
  NAME_FONT_OPTIONS,
  RELATIONSHIP_FONT_OPTIONS,
} from '../data/fonts';
import { CreditFields, CreditOutput, ParagraphImporter } from './CreditForm';
import { ColorPicker } from './ColorPicker';
import { FontPicker } from './FontPicker';
import { ReviewScreen, type ReviewItem } from './ReviewScreen';
import { ValidationPanel } from './ValidationPanel';
import { AppHeader, ServerChip } from './AppHeader';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Film,
  Plus,
  Save,
  Trash,
} from './Icon';
import type { ParsedCredit, AIProvider, AIProviderConfig } from '../lib/ai';
import { PROVIDER_LABELS, PROVIDER_REQUIRES_KEY } from '../lib/ai';
import { parseParagraph, type Warning } from '../lib/parser';
import {
  separarPersonas,
  validarEvento,
  type ValidationFix,
  type ValidationIssue,
} from '../lib/validation';
import {
  requestValidationSuggestion,
  type ValidationAIProposal,
  type ValidationAISuggestion,
} from '../lib/validation-ai';
import { RENDER_SERVER, checkServer, saveProject } from '../lib/projects';

const AI_STORAGE_KEY = 'credits-studio-ai-config';
const AUTOSAVE_DELAY = 1200;

type SaveState = 'idle' | 'saving' | 'saved' | 'error' | 'offline';

function serializeEvent(event: Event): string {
  // updatedAt cambia en cada edición; no debe forzar un guardado por sí solo.
  return JSON.stringify({ ...event, updatedAt: '' });
}

function aplicarFix(credits: Credit[], fix: ValidationFix): Credit[] {
  if (fix.kind === 'patches') {
    return credits.map((credit) => {
      const patch = fix.patches.find((entry) => entry.creditId === credit.id);
      return patch ? { ...credit, ...patch.patch } : credit;
    });
  }

  if (fix.kind === 'merge') {
    const [keepId, ...rest] = fix.creditIds;
    if (!keepId || !credits.some((credit) => credit.id === keepId)) return credits;
    const removed = new Set(rest);
    return credits
      .filter((credit) => !removed.has(credit.id))
      .map((credit) =>
        credit.id === keepId ? { ...credit, ...fix.patch, gender: undefined } : credit,
      )
      .map((credit, index) => ({ ...credit, order: index }));
  }

  const index = credits.findIndex((credit) => credit.id === fix.creditId);
  if (index < 0) return credits;
  const base = credits[index];
  const parts = fix.groups.map((name) => ({ ...base, id: crypto.randomUUID(), name }));
  return [...credits.slice(0, index), ...parts, ...credits.slice(index + 1)].map(
    (credit, order) => ({ ...credit, order }),
  );
}

function loadAIConfig(): { provider: AIProvider; apiKey: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AI_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return { provider: data.provider ?? 'ollama', apiKey: data.apiKey ?? '' };
  } catch {
    return null;
  }
}

interface EventEditorProps {
  event: Event;
  onExit: () => void;
}

export function EventEditor({ event, onExit }: EventEditorProps) {
  const [current, setCurrent] = useState<Event>(event);
  const [rendering, setRendering] = useState(false);
  const [processingAI, setProcessingAI] = useState(false);
  const [aiProvider, setAiProvider] = useState<AIProvider>('ollama');
  const [aiApiKey, setAiApiKey] = useState('');
  const [renderProgress, setRenderProgress] = useState<{ done: number; total: number; results: Array<{ name: string; ok: boolean; error?: string; outputPath?: string }> }>({ done: 0, total: 0, results: [] });
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [review, setReview] = useState<{ items: ReviewItem[]; warnings: Warning[]; unparsed: string[] } | null>(null);
  const [ignoredIssues, setIgnoredIssues] = useState<Set<string>>(new Set());
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, ValidationAISuggestion>>({});
  const [aiErrors, setAiErrors] = useState<Record<string, string>>({});
  const [aiLoadingIssueId, setAiLoadingIssueId] = useState<string | null>(null);
  const [exportConfirm, setExportConfirm] = useState<ValidationIssue[] | null>(null);
  const [fontsReady, setFontsReady] = useState<boolean>(
    () => typeof document === 'undefined' || !document.fonts || document.fonts.status === 'loaded',
  );
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(event.updatedAt);
  const lastSavedRef = useRef(serializeEvent(event));
  const saveSeq = useRef(0);

  const validation = useMemo(
    () =>
      validarEvento(
        current,
        // Antes de que las fuentes estén listas no se mide: así no se contamina
        // la caché de Auto-Fit con anchos de la fuente de respaldo.
        fontsReady ? {} : { measureText: () => undefined },
      ),
    [current, fontsReady],
  );

  const performSave = useCallback(async () => {
    if (!current) return;
    const sequence = ++saveSeq.current;
    setSaveState('saving');
    setSaveError(null);
    try {
      const updated = { ...current, updatedAt: new Date().toISOString() };
      const saved = await saveProject(updated);
      if (sequence === saveSeq.current) {
        lastSavedRef.current = serializeEvent(saved);
        setLastSavedAt(saved.updatedAt);
        setSaveState('saved');
      }
    } catch (err) {
      if (sequence === saveSeq.current) {
        setSaveError(err instanceof Error ? err.message : 'No se pudo guardar el proyecto');
        setSaveState('error');
      }
    }
  }, [current]);

  const saveCurrent = useCallback(async () => {
    await performSave();
  }, [performSave]);

  const updateEvent = useCallback((upd: Partial<Event>) => {
    setCurrent((prev) => (prev ? { ...prev, ...upd } : prev));
  }, []);

  const addCredit = useCallback(() => {
    setCurrent((prev) => {
      if (!prev) return prev;
      const credit = newCredit({ template: defaultTemplateForEventType(prev.type), order: prev.credits.length });
      return {
        ...prev,
        credits: [...prev.credits, credit],
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const updateCredit = useCallback((id: string, upd: Partial<Credit>) => {
    setCurrent((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        credits: prev.credits.map((credit) => (credit.id === id ? { ...credit, ...upd } : credit)),
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const removeCredit = useCallback((id: string) => {
    setCurrent((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        credits: prev.credits.filter((credit) => credit.id !== id),
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const duplicateCredit = useCallback((id: string) => {
    setCurrent((prev) => {
      if (!prev) return prev;
      const source = prev.credits.find((credit) => credit.id === id);
      if (!source) return prev;
      const copy = newCredit({
        ...source,
        name: `${source.name} (copia)`,
        order: prev.credits.length,
      });
      return {
        ...prev,
        credits: [...prev.credits, copy],
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const moveCredit = useCallback((id: string, dir: 'up' | 'down') => {
    setCurrent((prev) => {
      if (!prev) return prev;
      const credits = [...prev.credits];
      const index = credits.findIndex((credit) => credit.id === id);
      if (index < 0) return prev;
      const target = dir === 'up' ? index - 1 : index + 1;
      if (target < 0 || target >= credits.length) return prev;
      [credits[index], credits[target]] = [credits[target], credits[index]];
      return {
        ...prev,
        credits: credits.map((credit, order) => ({ ...credit, order })),
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const handleRetryWithAI = useCallback(async (text: string) => {
    if (!current) return;
    if (PROVIDER_REQUIRES_KEY[aiProvider] && !aiApiKey.trim()) {
      alert(`El proveedor ${PROVIDER_LABELS[aiProvider]} requiere una API key. Ingrésala en el importador.`);
      return;
    }
    setProcessingAI(true);
    try {
      const config: AIProviderConfig = {
        provider: aiProvider,
        apiKey: aiApiKey.trim() || undefined,
      };
      const res = await fetch(`${RENDER_SERVER}/api/ai-parse-batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paragraph: text, eventType: current.type, ai: config }),
      });
      if (!res.ok) {
        let detail = '';
        try {
          const errBody = await res.json();
          detail = errBody.error || '';
        } catch {
          // ignore
        }
        throw new Error(`IA error: ${res.status}${detail ? ' - ' + detail : ''}`);
      }
      const parsed: ParsedCredit[] = await res.json();
      const items: ReviewItem[] = parsed.map((p) => ({
        name: p.name,
        relationship: p.relationship,
        role: p.role,
        gender: p.gender,
        duration: Math.max(4, Math.min(8, p.duration || 5)),
        template: p.template,
        hasSurname: p.hasSurname,
      }));
      setReview((prev) => ({
        items: [...(prev?.items ?? []), ...items],
        warnings: prev?.warnings ?? [],
        unparsed: [],
      }));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al procesar con IA');
    } finally {
      setProcessingAI(false);
    }
  }, [current, aiProvider, aiApiKey]);

  const handleAiParseBatch = useCallback(async (paragraph: string) => {
    if (!current) return;

    // 1) Parser determinista local (siempre primero, sin red)
    const local = parseParagraph(paragraph, current.type);
    if (local.credits.length > 0 || local.unparsed.length > 0) {
      const items: ReviewItem[] = local.credits.map((p) => ({
        name: p.name,
        relationship: p.relationship,
        role: p.role,
        gender: p.gender,
        duration: Math.max(4, Math.min(8, p.duration || 5)),
        template: p.template,
        hasSurname: p.hasSurname,
      }));
      setReview({ items, warnings: local.warnings, unparsed: local.unparsed });
      return;
    }

    // 2) Fallback: IA solo si el parser local no reconoció nada
    await handleRetryWithAI(paragraph);
  }, [current, handleRetryWithAI]);

  const handleReviewAccept = useCallback((accepted: ReviewItem[]) => {
    setCurrent((prev) => {
      if (!prev) return prev;
      const now = new Date().toISOString();
      const newCredits = accepted.map((p, i) =>
        newCredit({
          name: p.name,
          relationship: p.relationship,
          role: p.role,
          gender: p.gender,
          hasSurname: p.hasSurname,
          template: p.template,
          duration: Math.max(4, Math.min(8, p.duration || 5)),
          order: prev.credits.length + i,
        })
      );
      return {
        ...prev,
        credits: [...prev.credits, ...newCredits],
        updatedAt: now,
      };
    });
    setReview(null);
  }, []);

  const handleApplyFix = useCallback((issue: ValidationIssue) => {
    if (!issue.fix) return;
    const fix = issue.fix;
    setCurrent((prev) =>
      prev
        ? {
            ...prev,
            credits: aplicarFix(prev.credits, fix),
            updatedAt: new Date().toISOString(),
          }
        : prev,
    );
  }, []);

  const handleIgnoreIssue = useCallback((issueId: string) => {
    setIgnoredIssues((prev) => new Set(prev).add(issueId));
  }, []);

  const handleRestoreIgnored = useCallback(() => {
    setIgnoredIssues(new Set());
  }, []);

  const handleEditCredit = useCallback((creditId: string) => {
    const element = document.getElementById(`credit-${creditId}`);
    element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  const handleAskAI = useCallback(async (issue: ValidationIssue) => {
    if (!current || !issue.aiAssist) return;
    const target = issue.targets[0];
    const credit = target ? current.credits.find((c) => c.id === target.creditId) : undefined;
    if (!credit) return;

    setAiLoadingIssueId(issue.id);
    setAiErrors((prev) => {
      const next = { ...prev };
      delete next[issue.id];
      return next;
    });

    try {
      const projectNames = [...new Set(
        current.credits.flatMap((c) => separarPersonas(c.name)).filter(Boolean),
      )];
      const suggestion = await requestValidationSuggestion(
        {
          kind: issue.aiAssist,
          name: credit.name,
          relationship: credit.relationship,
          role: credit.role,
          message: issue.message,
          projectNames,
        },
        { provider: aiProvider, apiKey: aiApiKey.trim() || undefined },
      );
      setAiSuggestions((prev) => ({ ...prev, [issue.id]: suggestion }));
    } catch (err) {
      setAiErrors((prev) => ({
        ...prev,
        [issue.id]: err instanceof Error ? err.message : 'No se pudo consultar la IA',
      }));
    } finally {
      setAiLoadingIssueId(null);
    }
  }, [current, aiProvider, aiApiKey]);

  const handleApplyAI = useCallback((issue: ValidationIssue, proposal: ValidationAIProposal) => {
    const target = issue.targets[0];
    if (!target) return;
    const patch: Partial<Credit> = {};
    if (proposal.name) patch.name = proposal.name;
    if (proposal.relationship) patch.relationship = proposal.relationship;
    if (proposal.role) patch.role = proposal.role;
    if (Object.keys(patch).length === 0) return;

    setCurrent((prev) =>
      prev
        ? {
            ...prev,
            credits: prev.credits.map((credit) =>
              credit.id === target.creditId ? { ...credit, ...patch } : credit,
            ),
            updatedAt: new Date().toISOString(),
          }
        : prev,
    );
    setAiSuggestions((prev) => {
      const next = { ...prev };
      delete next[issue.id];
      return next;
    });
  }, []);

  const handleOpenInFinder = async (filePath: string) => {
    if (!filePath) return;
    try {
      await fetch(`${RENDER_SERVER}/api/open-in-finder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: filePath }),
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo abrir en Finder');
    }
  };

  const handleDownloadJson = useCallback(async () => {
    if (!current) return;
    await saveEvent(current);
  }, [current]);

  const handleExit = useCallback(async () => {
    if (serverOnline) await performSave();
    onExit();
  }, [performSave, serverOnline, onExit]);

  const checkServerStatus = useCallback(async () => {
    setServerOnline(await checkServer());
  }, []);

  useEffect(() => {
    void checkServerStatus();
    const interval = setInterval(() => void checkServerStatus(), 10000);
    return () => clearInterval(interval);
  }, [checkServerStatus]);

  // Cargar configuración de IA guardada en localStorage al montar
  useEffect(() => {
    const saved = loadAIConfig();
    if (saved) {
      setAiProvider(saved.provider);
      setAiApiKey(saved.apiKey);
    }
  }, []);

  // Guardar configuración de IA en localStorage cuando cambie
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(AI_STORAGE_KEY, JSON.stringify({ provider: aiProvider, apiKey: aiApiKey }));
    }
  }, [aiProvider, aiApiKey]);

  // Revalidar cuando las fuentes terminen de cargar (medición real de Auto-Fit).
  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts) return;
    let active = true;
    document.fonts.ready.then(() => {
      if (active) setFontsReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Al cambiar de proyecto, los avisos y sugerencias anteriores ya no aplican.
  useEffect(() => {
    setIgnoredIssues(new Set());
    setAiSuggestions({});
    setAiErrors({});
    setAiLoadingIssueId(null);
    setExportConfirm(null);
  }, [current.id]);

  // Autoguardado: un solo guardado tras una pausa de edición.
  useEffect(() => {
    if (serverOnline === false) {
      setSaveState('offline');
      return;
    }
    if (serverOnline !== true) return;
    if (serializeEvent(current) === lastSavedRef.current) {
      setSaveState((prev) => (prev === 'offline' ? 'idle' : prev));
      return;
    }
    const timer = setTimeout(() => void performSave(), AUTOSAVE_DELAY);
    return () => clearTimeout(timer);
  }, [current, serverOnline, performSave]);

  const handleExport = async (force = false) => {
    const critical = validation.issues.filter(
      (issue) => !ignoredIssues.has(issue.id) && issue.severity === 'error',
    );
    if (!force && critical.length > 0) {
      setExportConfirm(critical);
      return;
    }
    if (!serverOnline) {
      alert('El servidor de render no está corriendo. Inícialo con:\n  npm run render-server\n(Asegúrate de tener Ollama en localhost:11434 si usas la IA)');
      return;
    }
    await saveCurrent();
    setRendering(true);
    setRenderProgress({ done: 0, total: current.credits.length, results: [] });

    try {
      const res = await fetch(`${RENDER_SERVER}/api/render/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: current }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Error del servidor: ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done: readerDone } = await reader.read();
        if (readerDone) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const msg = JSON.parse(line.slice(6));
          if (msg.type === 'progress') {
            setRenderProgress((prev) => ({
              ...prev,
              done: msg.index,
              results: [...prev.results, {
                name: msg.name,
                ok: msg.ok,
                error: msg.error,
                outputPath: msg.outputPath,
              }],
            }));
          }
          if (msg.type === 'end') {
            setRenderProgress((prev) => ({ ...prev, done: msg.done }));
          }
        }
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al exportar');
    } finally {
      setRendering(false);
    }
  };

  const projectDefaultTextColor =
    TEMPLATE_DEFAULT_TEXT_COLOR[defaultTemplateForEventType(current.type)] ?? DEFAULT_TEXT_COLOR;
  const canUseAI =
    serverOnline === true &&
    (!PROVIDER_REQUIRES_KEY[aiProvider] || aiApiKey.trim().length > 0);
  const totalDuration = current.credits.reduce((sum, credit) => sum + credit.duration, 0);
  const saveLabel =
    saveState === 'saving' ? 'Guardando…'
      : saveState === 'saved' ? 'Guardado'
        : saveState === 'error' ? 'Sin guardar'
          : saveState === 'offline' ? 'Servidor apagado'
            : 'Sin cambios';
  const lastSavedLabel = lastSavedAt
    ? new Date(lastSavedAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
    : '—';

  return (
    <div className="app-shell editor-shell">
      <AppHeader section="Editor" onHome={() => void handleExit()}>
        <ServerChip online={serverOnline} />
        <span className={`save-chip is-${saveState}`}>{saveLabel}</span>
        <button type="button" className="ghost" onClick={() => void saveCurrent()} disabled={saveState === 'saving'}>
          <Save size={16} />
          Guardar
        </button>
      </AppHeader>

      <main className="page editor-page">
        <div className="editor-grid">
          <div className="editor-main">
            <ParagraphImporter
              onProcessParagraph={handleAiParseBatch}
              aiLoading={processingAI}
              aiProvider={aiProvider}
              aiApiKey={aiApiKey}
              onAiProviderChange={setAiProvider}
              onAiApiKeyChange={setAiApiKey}
              providerLabels={PROVIDER_LABELS}
              providerRequiresKey={PROVIDER_REQUIRES_KEY}
            />

            <section className="panel credits-panel" aria-label="Créditos del proyecto">
              <div className="panel-head">
                <div>
                  <span className="eyebrow">Contenido</span>
                  <h2>
                    Créditos
                    <span className="count">{current.credits.length}</span>
                  </h2>
                </div>
                <button type="button" className="primary" onClick={addCredit}>
                  <Plus size={16} />
                  Agregar crédito
                </button>
              </div>

              {current.credits.length === 0 ? (
                <div className="empty-projects compact">
                  <h3>Sin créditos todavía</h3>
                  <p className="muted">
                    Pega un párrafo arriba para importarlos o agrega un crédito manualmente.
                  </p>
                  <button type="button" className="primary" onClick={addCredit}>
                    <Plus size={16} />
                    Agregar el primero
                  </button>
                </div>
              ) : (
                <div className="credit-list">
                  {current.credits.map((credit, index) => (
                    <article key={credit.id} id={`credit-${credit.id}`} className="credit-card">
                      <header className="credit-card-head">
                        <div className="credit-card-title">
                          <span className="credit-index">{String(index + 1).padStart(2, '0')}</span>
                          <div className="credit-card-copy">
                            <strong>{credit.name || 'Sin nombre'}</strong>
                            <span className="muted">
                              {credit.relationship || 'Sin categoría'} · {credit.duration}s
                            </span>
                          </div>
                        </div>
                        <div className="credit-card-actions">
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => moveCredit(credit.id, 'up')}
                            disabled={index === 0}
                            title="Subir"
                            aria-label={`Subir crédito ${index + 1}`}
                          >
                            <ChevronUp size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => moveCredit(credit.id, 'down')}
                            disabled={index === current.credits.length - 1}
                            title="Bajar"
                            aria-label={`Bajar crédito ${index + 1}`}
                          >
                            <ChevronDown size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => duplicateCredit(credit.id)}
                            title="Duplicar"
                            aria-label={`Duplicar crédito ${index + 1}`}
                          >
                            <Copy size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button danger"
                            onClick={() => removeCredit(credit.id)}
                            title="Eliminar"
                            aria-label={`Eliminar crédito ${index + 1}`}
                          >
                            <Trash size={16} />
                          </button>
                        </div>
                      </header>

                      <CreditFields
                        credit={credit}
                        eventType={current.type}
                        projectTextColor={current.textColor}
                        projectNameFontFamily={current.nameFontFamily}
                        projectRelationshipFontFamily={current.relationshipFontFamily}
                        onChange={(updated) => updateCredit(credit.id, updated)}
                      />
                      <CreditOutput credit={credit} onOpenInFinder={handleOpenInFinder} />
                    </article>
                  ))}
                </div>
              )}
            </section>

            <div id="validacion-proyecto">
              <ValidationPanel
                result={validation}
                credits={current.credits}
                ignored={ignoredIssues}
                aiSuggestions={aiSuggestions}
                aiErrors={aiErrors}
                aiLoadingId={aiLoadingIssueId}
                canUseAI={canUseAI}
                onApplyFix={handleApplyFix}
                onIgnore={handleIgnoreIssue}
                onRestoreIgnored={handleRestoreIgnored}
                onAskAI={handleAskAI}
                onApplyAI={handleApplyAI}
                onEditCredit={handleEditCredit}
              />
            </div>

            {renderProgress.total > 0 && (
              <div className="panel progress-card">
                <div className="progress-head">
                  <h3>Exportando videos</h3>
                  <span className="muted">
                    {renderProgress.done} de {renderProgress.total}
                  </span>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: `${Math.round((renderProgress.done / renderProgress.total) * 100)}%` }}
                  />
                </div>
                <div className="render-path">
                  Carpeta de salida: <code>output/{eventSlug(current.name)}/</code>
                </div>
                <div className="render-log">
                  {renderProgress.results.map((result, index) => (
                    <div key={index} className={`render-row ${result.ok ? 'is-ok' : 'is-fail'}`}>
                      <span>{result.ok ? '✓' : '✗'}</span>
                      <span>{result.name}</span>
                      <span className="muted">
                        {result.outputPath?.split('/').pop()}
                        {result.error ? ` · ${result.error}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <aside className="editor-aside">
            <section className="panel project-panel">
              <div className="panel-head">
                <span className="eyebrow">Proyecto</span>
                <h2>Datos y guardado</h2>
              </div>

              <div className="field">
                <label htmlFor="event-name">Nombre del proyecto</label>
                <input
                  id="event-name"
                  value={current.name}
                  onChange={(event) => updateEvent({ name: event.target.value })}
                />
              </div>

              <div className="field">
                <span className="field-label">Tipo de evento</span>
                <div className="segmented" role="group" aria-label="Tipo de evento">
                  <button
                    type="button"
                    className={current.type === 'xv' ? 'active' : ''}
                    onClick={() => updateEvent({ type: 'xv' })}
                  >
                    XV años
                  </button>
                  <button
                    type="button"
                    className={current.type === 'wedding' ? 'active' : ''}
                    onClick={() => updateEvent({ type: 'wedding' })}
                  >
                    Boda
                  </button>
                </div>
              </div>

              <div className="save-meta">
                <span>Último guardado</span>
                <strong>{lastSavedLabel}</strong>
              </div>

              {saveError && <div className="notice is-error">{saveError}</div>}

              <div className="aside-actions">
                <button type="button" className="ghost" onClick={() => void saveCurrent()} disabled={saveState === 'saving'}>
                  <Save size={15} />
                  Guardar ahora
                </button>
                <button type="button" className="ghost" onClick={() => void handleDownloadJson()}>
                  <Download size={15} />
                  Copia JSON
                </button>
              </div>
            </section>

            <section className="panel style-panel">
              <div className="panel-head">
                <span className="eyebrow">Estilo del proyecto</span>
                <h2>Tipografía y color</h2>
              </div>

              <FontPicker
                label="Fuente de los nombres"
                value={current.nameFontFamily}
                defaultFamily={DEFAULT_NAME_FONT_FAMILY}
                options={NAME_FONT_OPTIONS}
                sample="Nombre"
                onChange={(nameFontFamily) => updateEvent({ nameFontFamily })}
              />

              <div className="style-divider" aria-hidden="true" />

              <FontPicker
                label="Fuente de las categorías"
                value={current.relationshipFontFamily}
                defaultFamily={DEFAULT_RELATIONSHIP_FONT_FAMILY}
                options={RELATIONSHIP_FONT_OPTIONS}
                sample="Categoría"
                italic
                onChange={(relationshipFontFamily) => updateEvent({ relationshipFontFamily })}
              />

              <div className="style-divider" aria-hidden="true" />

              <ColorPicker
                value={current.textColor}
                defaultColor={projectDefaultTextColor}
                onChange={(textColor) => updateEvent({ textColor })}
              />
            </section>

            <section className="panel export-panel">
              <div className="panel-head">
                <span className="eyebrow">Salida</span>
                <h2>Exportar</h2>
              </div>

              <dl className="export-stats">
                <div>
                  <dt>Créditos</dt>
                  <dd>{current.credits.length}</dd>
                </div>
                <div>
                  <dt>Duración</dt>
                  <dd>{totalDuration}s</dd>
                </div>
                <div>
                  <dt>Formato</dt>
                  <dd>ProRes 4444</dd>
                </div>
              </dl>

              <button
                type="button"
                className="primary export-button"
                onClick={() => void handleExport()}
                disabled={rendering || !serverOnline || current.credits.length === 0}
              >
                <Film size={16} />
                {rendering ? 'Exportando…' : 'Exportar todos los créditos'}
              </button>

              {serverOnline === false && (
                <div className="notice is-warning">
                  Servidor de render no disponible. Ejecuta <code>npm run render-server</code> en otra terminal.
                </div>
              )}
              <p className="hint">
                Los errores críticos piden confirmación antes de exportar. Las advertencias no bloquean.
              </p>
            </section>
          </aside>
        </div>

        {review && (
          <ReviewScreen
            items={review.items}
            warnings={review.warnings}
            unparsed={review.unparsed}
            onAccept={handleReviewAccept}
            onCancel={() => setReview(null)}
            onRetryWithAI={handleRetryWithAI}
            aiLoading={processingAI}
          />
        )}

        {exportConfirm && (
          <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="Errores críticos antes de exportar">
            <div className="sheet">
              <span className="eyebrow">Antes de exportar</span>
              <h2>Hay errores críticos sin resolver</h2>
              <p className="muted">
                Estos errores pueden afectar la integridad del proyecto. Las advertencias no bloquean
                la exportación, pero conviene revisar esto antes de continuar.
              </p>
              <ul className="validation-targets">
                {exportConfirm.map((issue) => (
                  <li key={issue.id}><strong>{issue.title}:</strong> {issue.message}</li>
                ))}
              </ul>
              <div className="modal-actions">
                <button type="button" onClick={() => setExportConfirm(null)}>Cancelar</button>
                <button
                  type="button"
                  onClick={() => {
                    setExportConfirm(null);
                    document.getElementById('validacion-proyecto')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                >
                  Revisar validación
                </button>
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    setExportConfirm(null);
                    void handleExport(true);
                  }}
                >
                  Exportar de todos modos
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
