import { useEffect, useMemo, useRef, useState } from 'react';
import { continueRender, delayRender, getRemotionEnvironment } from 'remotion';
import {
  DEFAULT_NAME_FONT_FAMILY,
  DEFAULT_RELATIONSHIP_FONT_FAMILY,
} from '../data/fonts';

/** El texto puede ocupar como máximo el 90% del ancho (5% de margen por lado). */
export const SAFE_AREA_RATIO = 0.9;

/** Margen extra para absorber diferencias de medición entre canvas y layout CSS. */
const SAFETY_FACTOR = 0.98;

const REFERENCE_FONT_SIZE = 100;

export const NAME_FONT_FAMILY = DEFAULT_NAME_FONT_FAMILY;
export const RELATIONSHIP_FONT_FAMILY = DEFAULT_RELATIONSHIP_FONT_FAMILY;

/** Fuente de medición para la familia elegida; debe coincidir con la plantilla. */
export function fontMeasure(family: string, italic = false): string {
  return `${italic ? 'italic ' : ''}400 ${REFERENCE_FONT_SIZE}px ${family}`;
}

/** Mismas familias y pesos que usan las plantillas, a tamaño de referencia. */
export const NAME_MEASURE_FONT = fontMeasure(NAME_FONT_FAMILY);
export const RELATIONSHIP_MEASURE_FONT = fontMeasure(RELATIONSHIP_FONT_FAMILY, true);

export interface TextFitMetrics {
  text: string;
  /** Ancho medido a `referenceFontSize` px, sin letter-spacing. */
  measuredWidth: number;
  referenceFontSize: number;
  letterSpacingStartEm: number;
  letterSpacingEndEm: number;
  zoomEndScale: number;
}

export interface AutoFitParams extends TextFitMetrics {
  baseFontSize: number;
  maxWidth: number;
}

export function anchoMaximoSeguro(compositionWidth: number): number {
  return compositionWidth * SAFE_AREA_RATIO;
}

/** Número de caracteres a los que CSS aplica letter-spacing. */
function contarCaracteres(text: string): number {
  return Array.from(text).length;
}

/**
 * Ancho máximo por cada píxel de tamaño de fuente, considerando los dos
 * momentos críticos de la animación:
 * - Fade On: escala 1 y tracking expandido (máximo).
 * - Zoom: tracking final y escala máxima (1.06 por defecto).
 * El resultado es conservador: cubre todos los fotogramas intermedios.
 */
export function factorAnchoMaximo(metrics: TextFitMetrics): number {
  const n = contarCaracteres(metrics.text);
  if (n === 0) return 0;

  const widthPerFontPx =
    Number.isFinite(metrics.measuredWidth) && metrics.measuredWidth > 0
      ? metrics.measuredWidth / metrics.referenceFontSize
      : n * 0.6;

  const start = Math.max(0, metrics.letterSpacingStartEm);
  const end = Math.max(0, metrics.letterSpacingEndEm);
  // letter-spacing se suma después de cada carácter; el paddingLeft compensa
  // el último espacio, por eso se cuentan n + 1.
  const spacingExtra = n + 1;

  const duranteEntrada = widthPerFontPx + Math.max(start, end) * spacingExtra;
  const duranteZoom =
    (widthPerFontPx + end * spacingExtra) * Math.max(1, metrics.zoomEndScale);

  return Math.max(duranteEntrada, duranteZoom);
}

/**
 * Reduce el tamaño base solo lo necesario para que el texto completo quepa en
 * una línea dentro del área segura, incluso en el último fotograma del zoom.
 */
export function calcularTamanoAjustado(params: AutoFitParams): number {
  if (!Number.isFinite(params.maxWidth) || params.maxWidth <= 0) {
    return params.baseFontSize;
  }
  const factor = factorAnchoMaximo(params);
  if (factor <= 0) return params.baseFontSize;

  const ideal = (params.maxWidth / factor) * SAFETY_FACTOR;
  const ajustado = Math.min(params.baseFontSize, ideal);
  // Hacia abajo para no quedar por encima del ancho disponible por redondeo.
  return Math.max(0.1, Math.floor(ajustado * 100) / 100);
}

let canvasContext: CanvasRenderingContext2D | null | undefined;
const widthCache = new Map<string, number>();

/** Medición real con el mismo motor (Chromium) que usa Remotion. */
export function medirAnchoTexto(text: string, font: string): number | undefined {
  if (typeof document === 'undefined') return undefined;

  const key = `${font}\u0000${text}`;
  const cached = widthCache.get(key);
  if (cached !== undefined) return cached;

  if (canvasContext === undefined) {
    const canvas = document.createElement('canvas');
    canvasContext = canvas.getContext('2d');
  }
  if (!canvasContext) return undefined;

  canvasContext.font = font;
  const width = canvasContext.measureText(text).width;
  if (!Number.isFinite(width)) return undefined;

  widthCache.set(key, width);
  return width;
}

function fuentesListas(): boolean {
  return (
    typeof document === 'undefined' ||
    !document.fonts ||
    document.fonts.status === 'loaded'
  );
}

/**
 * Espera a que las fuentes estén listas antes de medir. Durante un render de
 * Remotion usa delayRender para que el primer fotograma ya tenga el tamaño final:
 * el delay se libera después de que React aplicó la medición, no antes.
 */
export function useFontsReady(): boolean {
  const [ready, setReady] = useState(fuentesListas);
  const handleRef = useRef<number | null>(null);

  useEffect(() => {
    if (ready) return;
    if (typeof document === 'undefined' || !document.fonts) {
      setReady(true);
      return;
    }

    let activo = true;
    if (getRemotionEnvironment().isRendering) {
      handleRef.current = delayRender('Auto-Fit: esperando fuentes');
    }

    document.fonts.ready.then(() => {
      if (activo) setReady(true);
    });

    return () => {
      activo = false;
    };
  }, [ready]);

  // Se ejecuta después del render que ya aplicó el tamaño medido.
  useEffect(() => {
    if (!ready || handleRef.current === null) return;
    continueRender(handleRef.current);
    handleRef.current = null;
  }, [ready]);

  // Si el componente se desmonta antes de medir, no dejar el render colgado.
  useEffect(() => {
    return () => {
      if (handleRef.current !== null) {
        continueRender(handleRef.current);
        handleRef.current = null;
      }
    };
  }, []);

  return ready;
}

export interface FitTextInput {
  text: string;
  baseFontSize: number;
  compositionWidth: number;
  measureFont: string;
  letterSpacingStartEm: number;
  letterSpacingEndEm: number;
  zoomEndScale: number;
}

/**
 * Tamaño de fuente estable para un texto: se calcula solo con el contenido y la
 * configuración de la animación, nunca con el fotograma actual.
 */
export function useAutoFitFontSize(input: FitTextInput): number {
  const fuentesOk = useFontsReady();

  return useMemo(() => {
    if (!fuentesOk) return input.baseFontSize;

    const measured = medirAnchoTexto(input.text, input.measureFont);
    return calcularTamanoAjustado({
      text: input.text,
      measuredWidth: measured ?? 0,
      referenceFontSize: REFERENCE_FONT_SIZE,
      baseFontSize: input.baseFontSize,
      maxWidth: anchoMaximoSeguro(input.compositionWidth),
      letterSpacingStartEm: input.letterSpacingStartEm,
      letterSpacingEndEm: input.letterSpacingEndEm,
      zoomEndScale: input.zoomEndScale,
    });
  }, [
    fuentesOk,
    input.text,
    input.baseFontSize,
    input.compositionWidth,
    input.measureFont,
    input.letterSpacingStartEm,
    input.letterSpacingEndEm,
    input.zoomEndScale,
  ]);
}
