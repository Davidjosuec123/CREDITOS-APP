import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Event, Credit, EventType } from '../data/schema';
import { newCredit, newEvent, eventSlug } from '../data/schema';
import { defaultTemplateForEventType } from '../templates/registry';
import { saveEvent, loadEventFromText } from '../data/storage';
import { DEFAULT_TEXT_COLOR, TEMPLATE_DEFAULT_TEXT_COLOR } from '../data/colors';
import { CreditEditor, CreditForm } from './CreditForm';
import { ColorPicker } from './ColorPicker';
import { ReviewScreen, type ReviewItem } from './ReviewScreen';
import { ValidationPanel } from './ValidationPanel';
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

const RENDER_SERVER = 'http://localhost:3001';
const AI_STORAGE_KEY = 'credits-studio-ai-config';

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

export function EventEditor() {
  const [events, setEvents] = useState<Event[]>([]);
  const [current, setCurrent] = useState<Event | null>(null);
  const [view, setView] = useState<'list' | 'editor'>('list');
  const [saving, setSaving] = useState(false);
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

  const createEvent = useCallback((type: EventType) => {
    const ev = newEvent({ type, name: `Nuevo ${type === 'xv' ? 'XV' : 'Boda'} Evento` });
    setCurrent(ev);
    setView('editor');
  }, []);

  const openEvent = useCallback((ev: Event) => {
    setCurrent(ev);
    setView('editor');
  }, []);

  const deleteEvent = useCallback((id: string) => {
    setEvents(events.filter((e) => e.id !== id));
    if (current?.id === id) { setCurrent(null); setView('list'); }
  }, [events, current]);

  const saveCurrent = useCallback(async () => {
    if (!current) return;
    setSaving(true);
    try {
      const updated = { ...current, updatedAt: new Date().toISOString() };
      await saveEvent(updated);
      setEvents((prev) => {
        const idx = prev.findIndex((e) => e.id === updated.id);
        if (idx >= 0) { const n = [...prev]; n[idx] = updated; return n; }
        return [...prev, updated];
      });
      setCurrent(updated);
    } finally {
      setSaving(false);
    }
  }, [current]);

  const updateEvent = useCallback((upd: Partial<Event>) => {
    setCurrent(current ? { ...current, ...upd } : null);
  }, [current]);

  const addCredit = useCallback(() => {
    if (!current) return;
    const credit = newCredit({ template: defaultTemplateForEventType(current.type) });
    const credits = [...current.credits, credit];
    setCurrent({ ...current, credits, updatedAt: new Date().toISOString() });
  }, [current]);

  const updateCredit = useCallback((id: string, upd: Partial<Credit>) => {
    if (!current) return;
    setCurrent({
      ...current,
      credits: current.credits.map((c) => (c.id === id ? { ...c, ...upd } : c)),
      updatedAt: new Date().toISOString(),
    });
  }, [current]);

  const removeCredit = useCallback((id: string) => {
    if (!current) return;
    setCurrent({
      ...current,
      credits: current.credits.filter((c) => c.id !== id),
      updatedAt: new Date().toISOString(),
    });
  }, [current]);

  const duplicateCredit = useCallback((id: string) => {
    if (!current) return;
    const src = current.credits.find((c) => c.id === id);
    if (!src) return;
    const copy = newCredit({ ...src, name: `${src.name} (copia)`, order: current.credits.length });
    setCurrent({
      ...current,
      credits: [...current.credits, copy],
      updatedAt: new Date().toISOString(),
    });
  }, [current]);

  const moveCredit = useCallback((id: string, dir: 'up' | 'down') => {
    if (!current) return;
    const credits = [...current.credits];
    const idx = credits.findIndex((c) => c.id === id);
    if (idx < 0) return;
    const target = dir === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= credits.length) return;
    [credits[idx], credits[target]] = [credits[target], credits[idx]];
    credits.forEach((c, i) => { c.order = i; });
    setCurrent({ ...current, credits, updatedAt: new Date().toISOString() });
  }, [current]);

  const handleRetryWithAI = useCallback(async (text: string) => {
    if (!current) return;
    if (PROVIDER_REQUIRES_KEY[aiProvider] && !aiApiKey.trim()) {
      alert(`El proveedor ${PROVIDER_LABELS[aiProvider]} requiere una API key. Ingrésala abajo.`);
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
    if (!current) return;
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
        order: current.credits.length + i,
      })
    );
    setCurrent({
      ...current,
      credits: [...current.credits, ...newCredits],
      updatedAt: now,
    });
    setReview(null);
  }, [current]);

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

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const ev = loadEventFromText(text);
      if (!ev) throw new Error('No es un proyecto válido de Credits Studio');
      setCurrent(ev);
      setEvents((prev) => (prev.find((p) => p.id === ev.id) ? prev : [...prev, ev]));
      setView('editor');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al cargar el proyecto');
    } finally {
      e.target.value = '';
    }
  };

  const checkServer = useCallback(async () => {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`${RENDER_SERVER}/api/health`, { signal: controller.signal });
      clearTimeout(timeout);
      setServerOnline(res.ok);
    } catch {
      setServerOnline(false);
    }
  }, []);

  useEffect(() => {
    checkServer();
    const interval = setInterval(checkServer, 10000);
    return () => clearInterval(interval);
  }, [checkServer]);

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
  }, [current?.id]);

  const handleExport = async (force = false) => {
    if (!current) return;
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

  if (view === 'list') {
    return (
      <div className="app">
        <div className="header">
          <h1>Credits Studio</h1>
          <span className="small">Generador local de créditos animados · XV & Boda</span>
        </div>
        <div className="nav">
          <a href="#" className="active" onClick={(e) => { e.preventDefault(); }}>Proyectos</a>
        </div>
        <div className="card">
          <h2>Proyectos</h2>
          <div className="row">
            <button className="primary" onClick={() => createEvent('xv')}>Nuevo evento XV</button>
            <button className="primary" onClick={() => createEvent('wedding')}>Nuevo evento Boda</button>
          </div>
          <div className="row">
            <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
              Abrir proyecto JSON
              <input type="file" accept=".json" onChange={handleFileChange} style={{ display: 'none' }} />
            </label>
          </div>
          {events.length === 0 ? (
            <div className="empty">Aún no hay proyectos. Crea un evento XV o Boda para empezar.</div>
          ) : (
            <table className="table">
              <thead><tr><th>Nombre</th><th>Tipo</th><th>Créditos</th><th>Actualizado</th><th></th></tr></thead>
              <tbody>
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td>{ev.name}</td>
                    <td>{ev.type === 'xv' ? 'XV' : 'Boda'}</td>
                    <td>{ev.credits.length}</td>
                    <td className="small">{new Date(ev.updatedAt).toLocaleString()}</td>
                    <td>
                      <button onClick={() => openEvent(ev)}>Abrir</button>
                      <button className="danger" onClick={() => deleteEvent(ev.id)}>Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  if (!current) return <div className="app">No hay evento seleccionado.</div>;

  const projectDefaultTextColor =
    TEMPLATE_DEFAULT_TEXT_COLOR[defaultTemplateForEventType(current.type)] ?? DEFAULT_TEXT_COLOR;
  const canUseAI =
    serverOnline === true &&
    (!PROVIDER_REQUIRES_KEY[aiProvider] || aiApiKey.trim().length > 0);

  return (
    <div className="app">
      <div className="header">
        <button onClick={() => setView('list')} style={{ background: 'none', border: 'none', color: 'var(--accent)', font: 'inherit', cursor: 'pointer', padding: 0 }}>← Volver a proyectos</button>
        <h1 style={{ margin: 0, fontSize: 20, flex: 1 }}>{current.name}</h1>
        <div className="row" style={{ gap: 8 }}>
          <select
            value={current.type}
            onChange={(e) => updateEvent({ type: e.target.value as EventType })}
          >
            <option value="xv">Quinceañera (XV)</option>
            <option value="wedding">Boda</option>
          </select>
          <button className="primary" onClick={saveCurrent} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar proyecto'}
          </button>
          <span className="small">
            {serverOnline === null ? 'Verificando servidor…' : serverOnline ? '● Servidor de render en línea' : '● Servidor de render desconectado'}
          </span>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <label>Nombre del evento</label>
        <input
          value={current.name}
          onChange={(e) => updateEvent({ name: e.target.value })}
        />
      </div>

      <div className="card">
        <h2>Color del texto del proyecto</h2>
        <div className="small" style={{ marginBottom: 4 }}>
          Este color se aplica a todos los créditos del proyecto.
        </div>
        <ColorPicker
          value={current.textColor}
          defaultColor={projectDefaultTextColor}
          onChange={(textColor) => updateEvent({ textColor })}
        />
      </div>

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

      <div className="card">
        <h2>Créditos ({current.credits.length})</h2>
        <div className="row" style={{ marginBottom: 12 }}>
          <button className="primary" onClick={addCredit}>+ Agregar crédito</button>
          <button
            className="primary"
            onClick={() => handleExport()}
            disabled={rendering || !serverOnline || current.credits.length === 0}
            style={{ marginLeft: 'auto' }}
          >
            {rendering ? 'Exportando…' : 'Exportar todos los créditos (video)'}
          </button>
        </div>

        {serverOnline === false && (
          <div className="result fail" style={{ marginTop: 10 }}>
            ⚠ Servidor de render no disponible. Ejecuta <code>npm run render-server</code> en otra terminal.
          </div>
        )}

        {current.credits.length === 0 && <div className="empty" style={{ padding: 20 }}>Sin créditos aún. Agrega uno para empezar.</div>}
        {current.credits.map((credit, i) => (
          <div key={credit.id} id={`credit-${credit.id}`} className="card" style={{ marginBottom: 10, padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="badge">Crédito #{i + 1}</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button onClick={() => duplicateCredit(credit.id)}>Duplicar</button>
                <button className="danger" onClick={() => removeCredit(credit.id)}>Eliminar</button>
              </div>
            </div>
            <CreditEditor
              credit={credit}
              eventType={current.type}
              projectTextColor={current.textColor}
              onChange={(c) => updateCredit(credit.id, c)}
              onProcessParagraph={handleAiParseBatch}
              aiLoading={processingAI}
              aiProvider={aiProvider}
              aiApiKey={aiApiKey}
              onAiProviderChange={setAiProvider}
              onAiApiKeyChange={setAiApiKey}
              providerLabels={PROVIDER_LABELS}
              providerRequiresKey={PROVIDER_REQUIRES_KEY}
            />
            <CreditForm
              key={credit.id}
              credit={credit}
              index={i}
              total={current.credits.length}
              onRemove={() => removeCredit(credit.id)}
              onDuplicate={() => duplicateCredit(credit.id)}
              onMove={(dir) => moveCredit(credit.id, dir)}
              onOpenInFinder={handleOpenInFinder}
            />
          </div>
        ))}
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
            <h2 style={{ marginTop: 0 }}>Hay errores críticos sin resolver</h2>
            <p className="small">
              Estos errores pueden afectar la integridad del proyecto. Las advertencias no bloquean
              la exportación, pero conviene revisar esto antes de continuar.
            </p>
            <ul className="validation-targets" style={{ marginBottom: 16 }}>
              {exportConfirm.map((issue) => (
                <li key={issue.id}><strong>{issue.title}:</strong> {issue.message}</li>
              ))}
            </ul>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button onClick={() => setExportConfirm(null)}>Cancelar</button>
              <button
                onClick={() => {
                  setExportConfirm(null);
                  document.getElementById('validacion-proyecto')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                Revisar validación
              </button>
              <button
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

      {renderProgress.total > 0 && (
        <div className="progress-card">
          <h3 style={{ margin: 0, marginBottom: 10, fontSize: 16 }}>Exportando videos</h3>
          <div className="progress-text">
            {renderProgress.done} de {renderProgress.total} completados
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${Math.round((renderProgress.done / renderProgress.total) * 100)}%` }} />
          </div>
          <div style={{ marginTop: 10, fontSize: 12, color: '#8a8a8a' }}>
            Carpeta de salida: <code>output/{eventSlug(current.name)}/</code>
          </div>
          <div style={{ marginTop: 8, maxHeight: 200, overflowY: 'auto', fontSize: 12, fontFamily: 'monospace', background: '#0a0a0a', padding: 8, borderRadius: 6, border: '1px solid #2a2a2a' }}>
            {renderProgress.results.map((r, i) => (
              <div key={i} style={{ marginBottom: 6, padding: 4, background: r.ok ? '#0f2a13' : '#2a0f0f', borderRadius: 4, border: `1px solid ${r.ok ? '#2d5a3a' : '#5a2d2d'}` }}>
                {r.ok ? '✓' : '✗'} {r.name} → {r.outputPath?.split('/').pop()}{r.error ? ` | ${r.error}` : ''}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
