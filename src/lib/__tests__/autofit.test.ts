import { describe, it, expect } from 'vitest';
import {
  anchoMaximoSeguro,
  calcularTamanoAjustado,
  factorAnchoMaximo,
  SAFE_AREA_RATIO,
  type TextFitMetrics,
} from '../autofit';

const WIDTH = 1920;
const MAX_WIDTH = anchoMaximoSeguro(WIDTH);
const REFERENCE_FONT_SIZE = 100;

const ANIMACION = {
  letterSpacingStartEm: 0.11,
  letterSpacingEndEm: 0,
  zoomEndScale: 1.06,
};

/** Ancho aproximado de Trajan: ~0.55 em por carácter. */
function medidaAprox(text: string): number {
  return Array.from(text).length * 55;
}

function metrics(text: string): TextFitMetrics {
  return {
    text,
    measuredWidth: medidaAprox(text),
    referenceFontSize: REFERENCE_FONT_SIZE,
    ...ANIMACION,
  };
}

function ajustar(text: string, baseFontSize = 56): number {
  return calcularTamanoAjustado({
    ...metrics(text),
    baseFontSize,
    maxWidth: MAX_WIDTH,
  });
}

describe('Auto-Fit - área segura', () => {
  it('deja 5% de margen por lado en 1920 px', () => {
    expect(SAFE_AREA_RATIO).toBe(0.9);
    expect(MAX_WIDTH).toBe(1728);
  });
});

describe('Auto-Fit - tamaño por crédito', () => {
  it('un nombre corto conserva el tamaño base', () => {
    expect(ajustar('Juan Pérez')).toBe(56);
  });

  it('un nombre largo se reduce solo lo necesario', () => {
    const size = ajustar('Patricia y Alejandro Orozco, Carlos Pineda, Lucía y Kevin');
    expect(size).toBeLessThan(56);
    expect(size).toBeGreaterThan(20);
  });

  it('textos más largos reciben tamaños cada vez menores', () => {
    const corto = ajustar('Patricia y Alejandro Orozco');
    const medio = ajustar('Patricia y Alejandro Orozco, Carlos Pineda, Lucía y Kevin');
    const largo = ajustar(
      'Patricia y Alejandro Orozco, Carlos Pineda, Lucía y Kevin, Ana María Rodríguez, Pedro Gómez, Elena Torres, Juan Pérez, María López, José Martínez, Sofía Ramírez',
    );
    expect(corto).toBeGreaterThan(medio);
    expect(medio).toBeGreaterThan(largo);
    expect(largo).toBeGreaterThan(0);
  });

  it('nunca aumenta por encima del tamaño base', () => {
    expect(ajustar('A', 56)).toBe(56);
    expect(ajustar('A', 26)).toBe(26);
  });

  it('el subtítulo se calcula por separado y no se reduce de más', () => {
    const subtitulo = ajustar('Padrinos de Regalo Sorpresa', 26);
    expect(subtitulo).toBe(26);
  });
});

describe('Auto-Fit - zoom y tracking', () => {
  it('considera la escala máxima del zoom', () => {
    const factor = factorAnchoMaximo({
      text: 'Texto',
      measuredWidth: 500,
      referenceFontSize: REFERENCE_FONT_SIZE,
      letterSpacingStartEm: 0,
      letterSpacingEndEm: 0,
      zoomEndScale: 1.06,
    });
    // 5 px de ancho por px de fuente × 1.06 al final del zoom.
    expect(factor).toBeCloseTo(5.3);
  });

  it('considera el tracking expandido al inicio del Fade On', () => {
    const factor = factorAnchoMaximo(metrics('ABCDE'));
    // 5 caracteres + 1 de padding, con 0.11 em de tracking.
    expect(factor).toBeCloseTo(2.75 + 0.11 * 6);
  });

  it('el tamaño elegido cabe en el peor fotograma de la animación', () => {
    const textos = [
      'Juan Pérez',
      'Patricia y Alejandro Orozco',
      'Patricia y Alejandro Orozco, Carlos Pineda, Lucía y Kevin',
      'Patricia y Alejandro Orozco, Carlos Pineda, Lucía y Kevin, Ana María Rodríguez, Pedro Gómez, Elena Torres, Juan Pérez, María López, José Martínez, Sofía Ramírez',
    ];

    for (const text of textos) {
      const size = ajustar(text);
      const anchoPeorCaso = size * factorAnchoMaximo(metrics(text));
      expect(anchoPeorCaso, `desborda: ${text}`).toBeLessThanOrEqual(MAX_WIDTH);
      expect(size).toBeGreaterThan(0);
    }
  });

  it('el tamaño no depende de la duración: solo del texto y la animación', () => {
    const texto = 'Patricia y Alejandro Orozco, Carlos Pineda, Lucía y Kevin';
    const size = ajustar(texto);
    const factor = factorAnchoMaximo(metrics(texto));
    expect(size * factor).toBeLessThanOrEqual(MAX_WIDTH);
    // La misma entrada produce siempre el mismo tamaño (determinista).
    expect(ajustar(texto)).toBe(size);
  });
});
