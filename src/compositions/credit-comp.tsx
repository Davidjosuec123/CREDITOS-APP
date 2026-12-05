import type { TemplateId } from '../data/schema';
import { getTemplate } from '../templates/registry';
import { normalizeHex } from '../data/colors';
import { DEFAULT_FADE_ON_CONFIG, fadeOnValues, type FadeOnConfig } from '../templates/fadeon';
import {
  NAME_MEASURE_FONT,
  RELATIONSHIP_MEASURE_FONT,
  useAutoFitFontSize,
} from '../lib/autofit';
import { useCurrentFrame } from 'remotion';
import {
  WIDTH,
  HEIGHT,
  FPS,
  DEFAULT_DURATION,
  NAME_FONT_SIZE,
  RELATIONSHIP_FONT_SIZE,
} from '../data/schema';

export const MAX_DURATION_SECONDS = 8;
export const MAX_FRAMES = MAX_DURATION_SECONDS * FPS;

export interface CreditCompositionProps {
  template: TemplateId;
  name: string;
  relationship: string;
  duration: number;
  /** Color sólido del texto (#RRGGBB). Si falta, usa el de la plantilla. */
  textColor?: string;
  /** Ajustes opcionales de la animación de entrada (Fase 4). */
  animation?: Partial<FadeOnConfig>;
}

export function CreditComposition(props: CreditCompositionProps) {
  const { template, name, relationship, duration, textColor, animation } = props;
  // Hooks siempre incondicionales, antes de cualquier return.
  const frame = useCurrentFrame();

  // El tamaño se decide con el texto y la animación, nunca con el fotograma:
  // así no cambia entre frames ni durante el Fade On.
  const fadeConfig: FadeOnConfig = { ...DEFAULT_FADE_ON_CONFIG, ...animation };
  const nameFontSize = useAutoFitFontSize({
    text: name,
    baseFontSize: NAME_FONT_SIZE,
    compositionWidth: WIDTH,
    measureFont: NAME_MEASURE_FONT,
    letterSpacingStartEm: fadeConfig.letterSpacingStartEm,
    letterSpacingEndEm: fadeConfig.letterSpacingEndEm,
    zoomEndScale: fadeConfig.zoomEndScale,
  });
  const relationshipFontSize = useAutoFitFontSize({
    text: relationship,
    baseFontSize: RELATIONSHIP_FONT_SIZE,
    compositionWidth: WIDTH,
    measureFont: RELATIONSHIP_MEASURE_FONT,
    letterSpacingStartEm: fadeConfig.letterSpacingStartEm,
    letterSpacingEndEm: fadeConfig.letterSpacingEndEm,
    zoomEndScale: fadeConfig.zoomEndScale,
  });

  const definition = getTemplate(template);
  const Template = definition?.component;
  if (!definition || !Template) {
    return null;
  }

  // El color guardado manda; si no hay o es inválido, se usa el original de la plantilla.
  const resolvedTextColor =
    normalizeHex(textColor ?? '') ?? definition.defaultTextColor;

  const { opacity, blur, letterSpacingEm, scale } = fadeOnValues(
    frame,
    FPS,
    Math.max(1, Math.round((duration > 0 ? duration : DEFAULT_DURATION) * FPS)),
    animation,
  );

  return (
    <div
      style={{
        width: WIDTH,
        height: HEIGHT,
        position: 'relative',
      }}
    >
      <Template
        name={name}
        relationship={relationship}
        duration={duration}
        width={WIDTH}
        height={HEIGHT}
        opacity={opacity}
        blur={blur}
        letterSpacingEm={letterSpacingEm}
        scale={scale}
        textColor={resolvedTextColor}
        nameFontSize={nameFontSize}
        relationshipFontSize={relationshipFontSize}
      />
    </div>
  );
}
