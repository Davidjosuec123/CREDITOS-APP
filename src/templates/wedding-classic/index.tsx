import { useCurrentFrame } from 'remotion';
import type { TemplateProps } from '../../data/schema';
import { fadeOnValues } from '../animations';
import { FPS } from '../../data/schema';

export function WeddingClassic({ name, relationship, duration, width, height }: TemplateProps) {
  const frame = useCurrentFrame();
  const totalFrames = Math.max(1, Math.round(duration * FPS));

  const nameFade = fadeOnValues(frame, totalFrames);
  const relFade = fadeOnValues(frame, totalFrames);

  return (
    <div
      style={{
        width,
        height,
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#FFFFFF',
      }}
    >
      <div
        style={{
          fontFamily: '"Trajan Pro", Trajan, serif',
          fontSize: 56,
          fontWeight: 400,
          color: '#FFFFFF',
          textAlign: 'center',
          lineHeight: 1.1,
          opacity: nameFade.opacity,
          filter: `blur(${nameFade.blur}px)`,
          transform: `scale(${nameFade.scale})`,
          transformOrigin: 'center',
          marginBottom: 20,
          letterSpacing: '3px',
        }}
      >
        {name}
      </div>
      <div
        style={{
          fontFamily: '"Lato", sans-serif',
          fontSize: 26,
          fontWeight: 400,
          fontStyle: 'italic',
          color: '#FFFFFF',
          textAlign: 'center',
          opacity: relFade.opacity,
          filter: `blur(${relFade.blur}px)`,
          transform: `scale(${relFade.scale})`,
          transformOrigin: 'center',
          letterSpacing: '1px',
        }}
      >
        {relationship}
      </div>
    </div>
  );
}
