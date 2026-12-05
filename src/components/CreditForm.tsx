import { useState } from 'react';
import type { Credit, TemplateId } from '../data/schema';
import { TEMPLATES_BY_EVENT, TEMPLATE_LABELS } from '../data/schema';
import { DEFAULT_TEXT_COLOR } from '../data/colors';
import { getTemplate } from '../templates/registry';
import type { AIProvider } from '../lib/ai';
import { ColorPicker } from './ColorPicker';
import { CreditPreview } from './CreditPreview';

interface CreditFormProps {
  credit: Credit;
  index: number;
  total: number;
  onRemove: () => void;
  onDuplicate: () => void;
  onMove: (dir: 'up' | 'down') => void;
  onOpenInFinder: (path: string) => void;
}

export function CreditForm({
  credit,
  index,
  total,
  onRemove,
  onDuplicate,
  onMove,
  onOpenInFinder,
}: CreditFormProps) {
  const [copied, setCopied] = useState(false);

  const handleOpenInFinder = () => {
    onOpenInFinder(credit.outputPath ?? '');
  };

  const handleCopyPath = async () => {
    const path = credit.outputPath ?? '';
    if (!path) return;
    try {
      await navigator.clipboard.writeText(path);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="credit">
      <div className="handle">≡</div>
      <div className="credit-body">
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <span className="credit-name">{credit.name || '(sin nombre)'}</span>
          <span className="badge">#{index + 1} de {total}</span>
          <span className="badge">{credit.duration}s</span>
        </div>
        {credit.relationship && <div className="credit-meta">{credit.relationship}</div>}
        <div className="credit-meta" style={{ marginTop: 6 }}>
          Plantilla: {TEMPLATE_LABELS[credit.template]}
        </div>
        {credit.outputPath && (
          <div className="credit-output" style={{ marginTop: 8, padding: 8, background: '#0f0f0f0f', borderRadius: 6, fontSize: 11, color: '#888', wordBreak: 'break-all' }}>
            <span style={{ fontWeight: 600, color: '#4ade80' }}>ARCHIVO:</span>{' '}
            {credit.outputPath.split('/').pop()}
          </div>
        )}
      </div>
      <div className="actions">
        <button onClick={() => onMove('up')} disabled={index === 0} title="Subir">↑</button>
        <button onClick={() => onMove('down')} disabled={index === total - 1} title="Bajar">↓</button>
        <button type="button" onClick={onDuplicate} title="Duplicar">Copiar</button>
        {credit.outputPath ? (
          <>
            <button type="button" onClick={handleCopyPath} title="Copiar ruta">
              {copied ? '✓ Copiado' : 'Copiar ruta'}
            </button>
            <button type="button" onClick={handleOpenInFinder} className="primary" title="Abrir en Finder">
              Ver en Finder
            </button>
          </>
        ) : (
          <button type="button" className="primary" disabled>Ver en Finder</button>
        )}
        <button type="button" className="danger" onClick={onRemove} title="Eliminar">×</button>
      </div>
    </div>
  );
}

interface CreditEditorProps {
  credit: Credit;
  eventType: 'xv' | 'wedding';
  onChange: (credit: Credit) => void;
  onProcessParagraph: (paragraph: string) => Promise<void>;
  aiLoading: boolean;
  aiProvider: AIProvider;
  aiApiKey: string;
  onAiProviderChange: (p: AIProvider) => void;
  onAiApiKeyChange: (k: string) => void;
  providerLabels: Record<AIProvider, string>;
  providerRequiresKey: Record<AIProvider, boolean>;
}

export function CreditEditor({ credit, eventType, onChange, onProcessParagraph, aiLoading, aiProvider, aiApiKey, onAiProviderChange, onAiApiKeyChange, providerLabels, providerRequiresKey }: CreditEditorProps) {
  const allowed = TEMPLATES_BY_EVENT[eventType];
  const [paragraph, setParagraph] = useState('');
  const [showKey, setShowKey] = useState(false);

  const handleProcessParagraph = async () => {
    if (!paragraph.trim()) return;
    await onProcessParagraph(paragraph);
    setParagraph('');
  };

  const requiresKey = providerRequiresKey[aiProvider];
  const providerOptions = Object.entries(providerLabels).map(([key, label]) => (
    <option key={key} value={key}>{label}</option>
  ));
  const defaultTextColor = getTemplate(credit.template)?.defaultTextColor ?? DEFAULT_TEXT_COLOR;

  return (
    <div className="card">
      <div className="ai-box">
        <h3>✨ Agregar crédito desde un párrafo</h3>
        <div className="ai-provider-row" style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
          <label style={{ fontSize: 12, color: '#8a8a8a', margin: 0 }}>Proveedor IA:</label>
          <select
            value={aiProvider}
            onChange={(e) => onAiProviderChange(e.target.value as AIProvider)}
            style={{ padding: '6px', borderRadius: '6px', border: '1px solid var(--line)', background: '#0a0a0a', color: '#fff', fontSize: 13 }}
          >
            {providerOptions}
          </select>
          {requiresKey && (
            <>
              <label style={{ fontSize: 12, color: '#8a8a8a', margin: 0 }}>API key:</label>
              <input
                type={showKey ? 'text' : 'password'}
                value={aiApiKey}
                onChange={(e) => onAiApiKeyChange(e.target.value)}
                placeholder="sk-…"
                style={{ padding: '6px', borderRadius: '6px', border: '1px solid var(--line)', background: '#0a0a0a', color: '#fff', fontSize: 13, minWidth: 140 }}
              />
              <button type="button" onClick={() => setShowKey(!showKey)} style={{ padding: '6px', fontSize: 12, background: 'transparent', border: 'none', color: '#4ade80', cursor: 'pointer' }}>
                {showKey ? 'Ocultar' : 'Mostrar'}
              </button>
            </>
          )}
        </div>
        <p className="small" style={{ margin: 0, marginBottom: 10 }}>
          Pega el texto completo con los nombres y parentes separados por puntos, saltos de línea o guiones.
        </p>
        <textarea
          value={paragraph}
          onChange={(e) => setParagraph(e.target.value)}
          placeholder="Ej: corte de honor Juan Josefo, Maria Antonieta; padrino de biblia Carlos Ruiz"
          rows={3}
        />
        <div style={{ marginTop: 10, display: 'flex', gap: 8, flexDirection: 'column' }}>
          <button className="primary" onClick={handleProcessParagraph} disabled={aiLoading || !paragraph.trim()}>
            {aiLoading ? 'Procesando con IA…' : 'Procesar con IA'}
          </button>
          {aiLoading && (
            <div className="ai-progress" style={{ marginTop: 8, height: 6, background: '#1a1a1a', borderRadius: 4, overflow: 'hidden', border: '1px solid #333' }}>
              <div style={{ height: '100%', width: '100%', background: '#4ade80', borderRadius: 4, animation: 'aiPulse 1.5s infinite ease-in-out' }} />
            </div>
          )}
          <button type="button" onClick={() => setParagraph('')} style={{ flex: 1 }}>Limpiar</button>
        </div>
        <p className="small" style={{ marginTop: 8 }}>
          Configura tu proveedor y API key arriba. Ollama es local y no necesita key.
        </p>
      </div>

      <div style={{ marginTop: 16 }} className="row">
        <div className="field">
          <label>Nombre</label>
          <input
            value={credit.name}
            onChange={(e) => onChange({ ...credit, name: e.target.value })}
            placeholder="Ej. María García"
          />
        </div>
        <div className="field">
          <label>Parentesco / categoría</label>
          <input
            value={credit.relationship}
            onChange={(e) => onChange({ ...credit, relationship: e.target.value })}
            placeholder="Ej. Madre / Chambelán / Padrino de Biblia"
          />
        </div>
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <div className="field">
          <label>Plantilla de animación</label>
          <select
            value={credit.template}
            onChange={(e) => onChange({ ...credit, template: e.target.value as TemplateId })}
          >
            {allowed.map((t) => (
              <option key={t} value={t}>{TEMPLATE_LABELS[t]}</option>
            ))}
          </select>
          <div className="small">Solo plantillas válidas para {eventType === 'xv' ? 'XV' : 'Boda'} se muestran.</div>
        </div>
        <div className="field" style={{ flexGrow: 0, flexShrink: 0, flexBasis: '170px' }}>
          <label>Duración (segundos)</label>
          <input
            type="number"
            min="4"
            max="8"
            step="1"
            value={credit.duration}
            onChange={(e) => {
              const v = Math.max(4, Math.min(8, Number(e.target.value) || 5));
              onChange({ ...credit, duration: v });
            }}
          />
        </div>
      </div>

      <div className="credit-design-row">
        <div className="credit-preview-col">
          <label>Vista previa</label>
          <CreditPreview
            template={credit.template}
            name={credit.name || 'Nombre'}
            relationship={credit.relationship || 'Parentesco'}
            duration={credit.duration}
            textColor={credit.textColor}
          />
        </div>
        <ColorPicker
          value={credit.textColor}
          defaultColor={defaultTextColor}
          onChange={(textColor) => onChange({ ...credit, textColor })}
        />
      </div>
    </div>
  );
}
