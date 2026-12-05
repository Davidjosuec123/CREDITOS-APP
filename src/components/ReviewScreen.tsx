import { useState } from 'react';
import type { Gender, TemplateId } from '../data/schema';
import type { Warning } from '../lib/parser';
import { AlertTriangle } from './Icon';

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

  const visible = drafts.map((draft, index) => ({ draft, index })).filter(({ index }) => !dismissed.has(index));

  const updateDraft = (index: number, patch: Partial<ReviewItem>) => {
    setDrafts((prev) => prev.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)));
  };

  const dismiss = (index: number) => {
    setDismissed((prev) => new Set(prev).add(index));
  };

  const handleAccept = () => {
    const accepted = drafts.filter((draft, index) => !dismissed.has(index) && draft.name.trim());
    if (accepted.length === 0 && unparsedDrafts.some((text) => text.trim())) {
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

  const updateUnparsed = (index: number, value: string) => {
    setUnparsedDrafts((prev) => prev.map((text, i) => (i === index ? value : text)));
  };

  const removeUnparsed = (index: number) => {
    setUnparsedDrafts((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="Revisar créditos">
      <div className="sheet review-sheet">
        <div className="review-head">
          <div>
            <span className="eyebrow">Paso previo</span>
            <h2>Revisar créditos antes de agregar</h2>
          </div>
          <span className="badge">
            {visible.length} crédito(s) · {warnings.length} aviso(s) · {unparsedDrafts.length} sin procesar
          </span>
        </div>

        {warnings.length > 0 && (
          <div className="review-block is-warning">
            <div className="review-block-head">
              <AlertTriangle size={16} />
              Avisos ({warnings.length})
            </div>
            {warnings.map((warning, index) => (
              <div key={index} className="review-warning">
                <span className="badge is-warning">{WARNING_LABELS[warning.type] ?? warning.type}</span>
                {warning.message}
              </div>
            ))}
          </div>
        )}

        {unparsedDrafts.length > 0 && (
          <div className="review-block is-unparsed">
            <div className="review-block-head">Texto sin procesar ({unparsedDrafts.length})</div>
            <p className="muted">
              Estos fragmentos no se reconocieron. Puedes editarlos, eliminarlos o reintentar con IA.
              Ningún nombre se descarta en silencio.
            </p>
            {unparsedDrafts.map((text, index) => (
              <div key={index} className="review-unparsed-row">
                <textarea
                  value={text}
                  onChange={(event) => updateUnparsed(index, event.target.value)}
                  rows={2}
                />
                <button
                  type="button"
                  className="icon-button danger"
                  onClick={() => removeUnparsed(index)}
                  title="Descartar fragmento"
                  aria-label="Descartar fragmento"
                >
                  ×
                </button>
              </div>
            ))}
            {onRetryWithAI && (
              <button type="button" className="ghost" onClick={() => void handleRetryAI()} disabled={aiLoading}>
                {aiLoading ? 'Reintentando con IA…' : 'Reintentar con IA'}
              </button>
            )}
          </div>
        )}

        <div className="review-block">
          <div className="review-block-head">Créditos propuestos ({visible.length})</div>
          {visible.length === 0 ? (
            <div className="empty-projects compact">
              <p className="muted">
                No hay créditos reconocidos. Edita el texto sin procesar o vuelve a intentarlo.
              </p>
            </div>
          ) : (
            <div className="review-list">
              {visible.map(({ draft, index }) => (
                <div key={index} className="review-row">
                  <input
                    value={draft.name}
                    onChange={(event) => updateDraft(index, { name: event.target.value })}
                    placeholder="Nombre"
                    aria-label="Nombre"
                  />
                  <input
                    value={draft.relationship + (draft.role ? ` (${draft.role})` : '')}
                    onChange={(event) => {
                      const value = event.target.value;
                      const match = value.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
                      if (match) updateDraft(index, { relationship: match[1], role: match[2] });
                      else updateDraft(index, { relationship: value, role: undefined });
                    }}
                    placeholder="Categoría"
                    aria-label="Categoría"
                  />
                  <input
                    type="number"
                    min={4}
                    max={8}
                    value={draft.duration}
                    onChange={(event) =>
                      updateDraft(index, { duration: Math.max(4, Math.min(8, Number(event.target.value) || 5)) })
                    }
                    aria-label="Duración en segundos"
                    className="review-duration"
                  />
                  <button
                    type="button"
                    className="icon-button danger"
                    onClick={() => dismiss(index)}
                    title="Quitar de la lista"
                    aria-label="Quitar de la lista"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {confirmingClear && (
          <div className="notice is-error">
            Vas a aceptar sin créditos y descartar el texto restante. ¿Continuar?
          </div>
        )}

        <div className="modal-actions">
          <button type="button" onClick={onCancel}>Cancelar</button>
          <button type="button" className="primary" onClick={handleAccept} disabled={visible.length === 0 && !confirmingClear}>
            Aceptar{visible.length > 0 ? ` y agregar ${visible.length}` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
