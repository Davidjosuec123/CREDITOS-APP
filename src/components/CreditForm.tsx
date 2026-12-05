import { useId, useState } from 'react';
import type { Credit, TemplateId } from '../data/schema';
import { TEMPLATES_BY_EVENT, TEMPLATE_LABELS } from '../data/schema';
import type { AIProvider } from '../lib/ai';
import { CreditPreview } from './CreditPreview';
import { Copy, ExternalLink, Sparkles } from './Icon';

interface ParagraphImporterProps {
  onProcessParagraph: (paragraph: string) => Promise<void>;
  aiLoading: boolean;
  aiProvider: AIProvider;
  aiApiKey: string;
  onAiProviderChange: (provider: AIProvider) => void;
  onAiApiKeyChange: (key: string) => void;
  providerLabels: Record<AIProvider, string>;
  providerRequiresKey: Record<AIProvider, boolean>;
}

export function ParagraphImporter({
  onProcessParagraph,
  aiLoading,
  aiProvider,
  aiApiKey,
  onAiProviderChange,
  onAiApiKeyChange,
  providerLabels,
  providerRequiresKey,
}: ParagraphImporterProps) {
  const [paragraph, setParagraph] = useState('');
  const [showKey, setShowKey] = useState(false);
  const paragraphId = useId();
  const providerId = useId();
  const keyId = useId();
  const requiresKey = providerRequiresKey[aiProvider];

  const handleProcess = async () => {
    if (!paragraph.trim()) return;
    await onProcessParagraph(paragraph);
    setParagraph('');
  };

  return (
    <section className="panel importer" aria-labelledby="importer-title">
      <div className="panel-head">
        <div>
          <span className="eyebrow">Importar</span>
          <h2 id="importer-title">Agregar desde un párrafo</h2>
        </div>
        <span className="badge">Local primero · IA si hace falta</span>
      </div>

      <p className="muted importer-hint">
        Pega el texto completo con nombres y parentescos separados por puntos, saltos de línea o
        guiones. El parser local se ejecuta primero; la IA solo entra si no reconoce nada.
      </p>

      <label className="sr-only" htmlFor={paragraphId}>
        Texto con nombres y parentescos
      </label>
      <textarea
        id={paragraphId}
        value={paragraph}
        onChange={(event) => setParagraph(event.target.value)}
        placeholder="Ej: corte de honor Juan Josefo, María Antonieta; padrino de biblia Carlos Ruiz"
        rows={4}
      />

      <div className="importer-config">
        <div className="field compact">
          <label htmlFor={providerId}>Proveedor IA</label>
          <select
            id={providerId}
            value={aiProvider}
            onChange={(event) => onAiProviderChange(event.target.value as AIProvider)}
          >
            {Object.entries(providerLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {requiresKey && (
          <div className="field compact">
            <label htmlFor={keyId}>API key</label>
            <div className="key-row">
              <input
                id={keyId}
                type={showKey ? 'text' : 'password'}
                value={aiApiKey}
                onChange={(event) => onAiApiKeyChange(event.target.value)}
                placeholder="sk-…"
                autoComplete="off"
              />
              <button type="button" className="ghost" onClick={() => setShowKey((value) => !value)}>
                {showKey ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </div>
        )}

        <div className="importer-actions">
          <button
            type="button"
            className="primary"
            onClick={() => void handleProcess()}
            disabled={aiLoading || !paragraph.trim()}
          >
            <Sparkles size={16} />
            {aiLoading ? 'Procesando…' : 'Procesar texto'}
          </button>
          <button type="button" className="ghost" onClick={() => setParagraph('')} disabled={!paragraph}>
            Limpiar
          </button>
        </div>
      </div>

      <p className="hint importer-note">
        Ollama es local y no necesita key. La IA nunca agrega nombres que no estén en el texto.
      </p>
    </section>
  );
}

interface CreditFieldsProps {
  credit: Credit;
  eventType: 'xv' | 'wedding';
  projectTextColor?: string;
  projectNameFontFamily?: string;
  projectRelationshipFontFamily?: string;
  onChange: (credit: Credit) => void;
}

export function CreditFields({
  credit,
  eventType,
  projectTextColor,
  projectNameFontFamily,
  projectRelationshipFontFamily,
  onChange,
}: CreditFieldsProps) {
  const allowed = TEMPLATES_BY_EVENT[eventType];

  return (
    <div className="credit-fields">
      <div className="credit-fields-grid">
        <div className="field field-wide">
          <label htmlFor={`name-${credit.id}`}>Nombre</label>
          <input
            id={`name-${credit.id}`}
            value={credit.name}
            onChange={(event) => onChange({ ...credit, name: event.target.value })}
            placeholder="Ej. María García"
          />
        </div>

        <div className="field">
          <label htmlFor={`relationship-${credit.id}`}>Parentesco / categoría</label>
          <input
            id={`relationship-${credit.id}`}
            value={credit.relationship}
            onChange={(event) => onChange({ ...credit, relationship: event.target.value })}
            placeholder="Ej. Madre / Chambelán / Padrino de Biblia"
          />
        </div>

        <div className="field">
          <label htmlFor={`template-${credit.id}`}>Plantilla de animación</label>
          <select
            id={`template-${credit.id}`}
            value={credit.template}
            onChange={(event) => onChange({ ...credit, template: event.target.value as TemplateId })}
          >
            {allowed.map((template) => (
              <option key={template} value={template}>
                {TEMPLATE_LABELS[template]}
              </option>
            ))}
          </select>
          <span className="hint">Solo se muestran las plantillas del tipo de evento.</span>
        </div>

        <div className="field field-duration">
          <label htmlFor={`duration-${credit.id}`}>Duración</label>
          <div className="duration-row">
            <input
              id={`duration-${credit.id}`}
              type="number"
              min="4"
              max="8"
              step="1"
              value={credit.duration}
              onChange={(event) => {
                const value = Math.max(4, Math.min(8, Number(event.target.value) || 5));
                onChange({ ...credit, duration: value });
              }}
            />
            <span className="hint">4–8 s</span>
          </div>
        </div>
      </div>

      <div className="credit-preview-col">
        <span className="field-label">Vista previa</span>
        <CreditPreview
          template={credit.template}
          name={credit.name || 'Nombre'}
          relationship={credit.relationship || 'Parentesco'}
          duration={credit.duration}
          textColor={projectTextColor}
          nameFontFamily={projectNameFontFamily}
          relationshipFontFamily={projectRelationshipFontFamily}
        />
      </div>
    </div>
  );
}

interface CreditOutputProps {
  credit: Credit;
  onOpenInFinder: (path: string) => void;
}

export function CreditOutput({ credit, onOpenInFinder }: CreditOutputProps) {
  const [copied, setCopied] = useState(false);
  const path = credit.outputPath ?? '';

  if (!path) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(path);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // El portapapeles puede estar bloqueado; no es un error del proyecto.
    }
  };

  return (
    <div className="credit-output">
      <span className="credit-output-name">
        <span className="credit-output-label">ARCHIVO</span>
        {path.split('/').pop()}
      </span>
      <div className="credit-output-actions">
        <button type="button" className="ghost" onClick={() => void handleCopy()}>
          <Copy size={14} />
          {copied ? 'Copiado' : 'Copiar ruta'}
        </button>
        <button type="button" className="ghost" onClick={() => onOpenInFinder(path)}>
          <ExternalLink size={14} />
          Ver en Finder
        </button>
      </div>
    </div>
  );
}
