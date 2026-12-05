import { useState } from 'react';
import type { Gender, TemplateId } from '../data/schema';
import type { Warning } from '../lib/parser';

export interface ReviewItem {
  name: string;
  relationship: string;
  role?: string;
  gender?: Gender;
  duration: number;
  template: TemplateId;
  hasSurname?: boolean;
}

interface ReviewScreenProps {
  items: ReviewItem[];
  warnings: Warning[];
  unparsed: string[];
  onAccept: (items: ReviewItem[]) => void;
  onCancel: () => void;
  onRetryWithAI?: (unparsedText: string) => Promise<void>;
  aiLoading?: boolean;
}

const WARNING_LABELS: Record<string, string> = {
  nombre_omitido: 'Nombre omitido',
  nombre_inventado: 'Nombre inventado',
  categoria_desconocida: 'Categoría desconocida',
  fallo_ia: 'Fallo de IA',
  mezcla_apellido: 'Mezcla con/sin apellido',
  genero_ambiguo: 'Género ambiguo',
  nombre_duplicado: 'Nombre duplicado',
};

export function ReviewScreen({
  items,
  warnings,
  unparsed,
  onAccept,
  onCancel,
  onRetryWithAI,
  aiLoading = false,
}: ReviewScreenProps) {
  const [drafts, setDrafts] = useState<ReviewItem[]>(items);
  const [dismissed, setDismissed] = useState<Set<number>>(new Set());
  const [unparsedDrafts, setUnparsedDrafts] = useState<string[]>(unparsed);
  const [confirmingClear, setConfirmingClear] = useState(false);

  const visible = drafts.map((d, i) => ({ d, i })).filter(({ i }) => !dismissed.has(i));

  const updateDraft = (idx: number, patch: Partial<ReviewItem>) => {
    setDrafts((prev) => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  };

  const dismiss = (idx: number) => {
    setDismissed((prev) => new Set(prev).add(idx));
  };

  const handleAccept = () => {
    const accepted = drafts.filter((d, i) => !dismissed.has(i) && d.name.trim());
    if (accepted.length === 0 && unparsedDrafts.some((u) => u.trim())) {
      if (!confirmingClear) {
        setConfirmingClear(true);
        return;
      }
    }
    onAccept(accepted);
  };

  const handleRetryAI = async () => {
    const text = unparsedDrafts.join('\n').trim();
    if (!text || !onRetryWithAI) return;
    await onRetryWithAI(text);
  };

  const updateUnparsed = (idx: number, value: string) => {
    setUnparsedDrafts((prev) => prev.map((u, i) => (i === idx ? value : u)));
  };

  const removeUnparsed = (idx: number) => {
    setUnparsedDrafts((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.8)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <div
        style={{
          background: '#111',
          border: '1px solid #2a2a2a',
          borderRadius: 10,
          width: 'min(760px, 100%)',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: 24,
        }}
      >
        <h2 style={{ marginTop: 0, fontSize: 18 }}>Revisar créditos antes de agregar</h2>
        <p className="small" style={{ marginTop: 0 }}>
          {visible.length} crédito(s) propuesto(s) · {warnings.length} aviso(s) · {unparsedDrafts.length} texto sin procesar
        </p>

        {warnings.length > 0 && (
          <div
            style={{
              background: '#2a2208',
              border: '1px solid #6b5a1a',
              borderRadius: 8,
              padding: 12,
              marginBottom: 14,
            }}
          >
            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6, color: '#fbbf24' }}>
              Avisos ({warnings.length})
            </div>
            {warnings.map((w, i) => (
              <div key={i} style={{ fontSize: 12, color: '#e8d48b', marginBottom: 4 }}>
                <span
                  style={{
                    background: '#3d3410',
                    borderRadius: 4,
                    padding: '1px 6px',
                    marginRight: 6,
                    fontSize: 11,
                  }}
                >
                  {WARNING_LABELS[w.type] ?? w.type}
                </span>
                {w.message}
              </div>
            ))}
          </div>
        )}

        {unparsedDrafts.length > 0 && (
          <div
            style={{
              background: '#1a1210',
              border: '1px solid #5a3a2a',
              borderRadius: 8,
              padding: 12,
              marginBottom: 14,
            }}
          >
            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6, color: '#fb923c' }}>
              Texto sin procesar ({unparsedDrafts.length})
            </div>
            <p className="small" style={{ margin: '0 0 8px' }}>
              Estos fragmentos no se reconocieron. Puedes editarlos, eliminarlos o reintentar con IA.
              Ningún nombre se descarta en silencio.
            </p>
            {unparsedDrafts.map((u, i) => (
              <div key={i} style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
                <textarea
                  value={u}
                  onChange={(e) => updateUnparsed(i, e.target.value)}
                  rows={2}
                  style={{
                    flex: 1,
                    background: '#0a0a0a',
                    border: '1px solid #333',
                    borderRadius: 6,
                    color: '#fff',
                    fontSize: 12,
                    padding: 6,
                    fontFamily: 'inherit',
                  }}
                />
                <button className="danger" onClick={() => removeUnparsed(i)} title="Descartar fragmento">
                  ×
                </button>
              </div>
            ))}
            {onRetryWithAI && (
              <button onClick={handleRetryAI} disabled={aiLoading} style={{ marginTop: 4 }}>
                {aiLoading ? 'Reintentando con IA…' : '↻ Reintentar con IA'}
              </button>
            )}
          </div>
        )}

        <div className="result warn" style={{ marginBottom: 14 }}>
          <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>
            Créditos propuestos ({visible.length})
          </div>
          {visible.length === 0 ? (
            <div className="empty">
              No hay créditos reconocidos. Edita el texto sin procesar o vuelve a intentarlo.
            </div>
          ) : (
            visible.map(({ d, i }) => (
              <div
                key={i}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr 70px auto',
                  gap: 8,
                  alignItems: 'center',
                  padding: '8px 0',
                  borderBottom: '1px solid #1e1e1e',
                }}
              >
                <input
                  value={d.name}
                  onChange={(e) => updateDraft(i, { name: e.target.value })}
                  placeholder="Nombre"
                  style={{
                    background: '#0a0a0a',
                    border: '1px solid #333',
                    borderRadius: 6,
                    color: '#fff',
                    fontSize: 13,
                    padding: '6px 8px',
                  }}
                />
                <input
                  value={d.relationship + (d.role ? ` (${d.role})` : '')}
                  onChange={(e) => {
                    const v = e.target.value;
                    const m = v.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
                    if (m) updateDraft(i, { relationship: m[1], role: m[2] });
                    else updateDraft(i, { relationship: v, role: undefined });
                  }}
                  placeholder="Categoría"
                  style={{
                    background: '#0a0a0a',
                    border: '1px solid #333',
                    borderRadius: 6,
                    color: '#fff',
                    fontSize: 13,
                    padding: '6px 8px',
                  }}
                />
                <input
                  type="number"
                  min={4}
                  max={8}
                  value={d.duration}
                  onChange={(e) =>
                    updateDraft(i, { duration: Math.max(4, Math.min(8, Number(e.target.value) || 5)) })
                  }
                  style={{
                    background: '#0a0a0a',
                    border: '1px solid #333',
                    borderRadius: 6,
                    color: '#fff',
                    fontSize: 13,
                    padding: '6px 8px',
                    width: 70,
                  }}
                />
                <button className="danger" onClick={() => dismiss(i)} title="Quitar de la lista">
                  ×
                </button>
              </div>
            ))
          )}
        </div>

        {confirmingClear && (
          <div
            style={{
              background: '#2a0f0f',
              border: '1px solid #5a2d2d',
              borderRadius: 8,
              padding: 10,
              marginBottom: 12,
              fontSize: 13,
            }}
          >
            Vas a aceptar sin créditos y descartar el texto restante. ¿Continuar?
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button onClick={onCancel}>Cancelar</button>
          <button className="primary" onClick={handleAccept} disabled={visible.length === 0 && !confirmingClear}>
            Aceptar{visible.length > 0 ? ` y agregar ${visible.length}` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
