import type { FontOption } from '../data/fonts';
import { Check } from './Icon';

interface FontPickerProps {
  label: string;
  value?: string;
  defaultFamily: string;
  options: FontOption[];
  /** Texto de muestra; por defecto "Aa". */
  sample?: string;
  /** La categoría se dibuja en cursiva en la plantilla. */
  italic?: boolean;
  onChange: (family: string) => void;
}

export function FontPicker({
  label,
  value,
  defaultFamily,
  options,
  sample = 'Aa',
  italic = false,
  onChange,
}: FontPickerProps) {
  const selected = value || defaultFamily;

  return (
    <div className="font-picker">
      <div className="font-picker-head">
        <span className="field-label">{label}</span>
        {selected !== defaultFamily && (
          <button type="button" className="link" onClick={() => onChange(defaultFamily)}>
            Restaurar
          </button>
        )}
      </div>

      <div className="font-options" role="radiogroup" aria-label={label}>
        {options.map((option) => {
          const active = option.family === selected;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              className={`font-option ${active ? 'is-active' : ''}`}
              onClick={() => onChange(option.family)}
              title={option.label}
            >
              <span
                className="font-option-sample"
                style={{ fontFamily: option.family, fontStyle: italic ? 'italic' : 'normal' }}
              >
                {sample}
              </span>
              <span
                className="font-option-label"
                style={{ fontFamily: option.family, fontStyle: italic ? 'italic' : 'normal' }}
              >
                {option.label}
              </span>
              <span className="font-option-check" aria-hidden="true">
                {active && <Check size={14} />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
