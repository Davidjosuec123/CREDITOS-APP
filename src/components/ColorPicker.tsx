import { useEffect, useId, useState } from 'react';
import {
  COLOR_GROUPS,
  describeColor,
  findColorPreset,
  isValidHex,
  normalizeHex,
} from '../data/colors';

interface ColorPickerProps {
  /** Color guardado en el crédito. `undefined` = color original de la plantilla. */
  value: string | undefined;
  /** Color original de la plantilla (para "Restaurar"). */
  defaultColor: string;
  onChange: (hex: string | undefined) => void;
}

export function ColorPicker({ value, defaultColor, onChange }: ColorPickerProps) {
  const current = normalizeHex(value ?? '') ?? defaultColor;
  const [hexInput, setHexInput] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();

  // Sincroniza el campo cuando el color cambia desde fuera (preset, restaurar, plantilla).
  useEffect(() => {
    setHexInput(current);
    setError(null);
  }, [current]);

  const applyHex = (raw: string) => {
    setHexInput(raw);
    if (raw.trim() === '') {
      setError(null);
      return;
    }
    const normalized = normalizeHex(raw);
    if (!normalized) {
      setError('HEX inválido. Usa #RRGGBB o #RGB.');
      return;
    }
    setError(null);
    onChange(normalized);
  };

  const handleNativeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const normalized = normalizeHex(event.target.value);
    if (!normalized) return;
    setHexInput(normalized);
    setError(null);
    onChange(normalized);
  };

  const handlePreset = (hex: string) => {
    setHexInput(hex);
    setError(null);
    onChange(hex);
  };

  const handleRestore = () => {
    setError(null);
    setHexInput(defaultColor);
    onChange(undefined);
  };

  return (
    <div className="color-picker">
      <div className="color-picker-head">
        <div>
          <div className="color-picker-title">Color del texto</div>
          <div className="small">Se aplica al nombre y al parentesco de este crédito.</div>
        </div>
        <button
          type="button"
          className="link"
          onClick={handleRestore}
          disabled={value === undefined}
        >
          Restaurar color original
        </button>
      </div>

      {COLOR_GROUPS.map((group) => (
        <div key={group.id} className="color-group">
          <div className="color-group-label">{group.label}</div>
          <div className="color-swatches">
            {group.colors.map((preset) => {
              const selected = preset.hex === current;
              return (
                <button
                  key={preset.hex}
                  type="button"
                  className={selected ? 'color-swatch selected' : 'color-swatch'}
                  title={`${preset.name} · ${preset.hex}`}
                  aria-label={`${preset.name} ${preset.hex}`}
                  aria-pressed={selected}
                  onClick={() => handlePreset(preset.hex)}
                >
                  <span
                    className="color-swatch-chip"
                    style={{ background: preset.hex }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div className="color-selected">
        <span
          className="color-swatch-chip color-selected-chip"
          style={{ background: current }}
        />
        <span className="color-selected-name">
          {findColorPreset(current) ? describeColor(current) : 'Color actual'}
        </span>
        <span className="color-selected-hex">{current}</span>
      </div>

      <div className="color-custom">
        <label htmlFor={inputId}>Personalizado</label>
        <div className="color-custom-row">
          <input
            type="color"
            className="color-native"
            value={current}
            onChange={handleNativeChange}
            aria-label="Selector de color personalizado"
          />
          <input
            id={inputId}
            className="color-hex"
            value={hexInput}
            onChange={(event) => applyHex(event.target.value)}
            onBlur={() => {
              if (hexInput.trim() !== '' && !isValidHex(hexInput)) {
                setError('HEX inválido. Usa #RRGGBB o #RGB.');
              }
            }}
            placeholder="#CEF3FF"
            spellCheck={false}
            autoComplete="off"
            aria-invalid={error !== null}
          />
          <button
            type="button"
            onClick={() => applyHex(hexInput)}
            disabled={!isValidHex(hexInput)}
          >
            Aplicar
          </button>
        </div>
        {error && <div className="color-error">{error}</div>}
      </div>
    </div>
  );
}
