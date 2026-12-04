import type { TemplateId } from '../data/schema';
import { getTemplate } from '../templates/registry';
import { fadeOnValues } from '../templates/fadeon';
import { useCurrentFrame } from 'remotion';
import { WIDTH, HEIGHT, FPS } from '../data/schema';

export const MAX_DURATION_SECONDS = 8;
export const MAX_FRAMES = MAX_DURATION_SECONDS * FPS;

export interface CreditCompositionProps {
  template: TemplateId;
  name: string;
  relationship: string;
  duration: number;
  // Fade On animation parameters (computed from useCurrentFrame)
  opacity?: number;
  blur?: number;
  letterSpacingEm?: number;
}

export function CreditComposition(props: CreditCompositionProps) {
  const { template, name, relationship, duration } = props;
  const Template = getTemplate(template)?.component;

  if (!Template) {
    return null;
  }

  // Compute Fade On animation values based on current frame
  const frame = useCurrentFrame();
  const totalFrames = Math.max(1, duration * FPS);
  const { opacity, blur, letterSpacingEm } = fadeOnValues(frame, totalFrames);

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
      />
    </div>
  );
}
