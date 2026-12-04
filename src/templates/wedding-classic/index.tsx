import { useCurrentFrame } from 'remotion';
import type { TemplateProps } from '../../data/schema';
import { fadeOnValues } from '../fadeon';
import { FPS } from '../../data/schema';

export function WeddingClassic({ name, relationship, duration, width, height }: TemplateProps) {
  const frame = useCurrentFrame();
  const totalFrames = Math.max(1, Math.round(duration * FPS));
  const f = fadeOnValues(frame, totalFrames);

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
          textShadow: '0 0 6px rgba(0,0,0,0.5)',
          marginBottom: 20,
          letterSpacing: `${f.letterSpacingEm}em`,
          paddingLeft: `${f.letterSpacingEm}em`,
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
          textShadow: '0 0 6px rgba(0,0,0,0.5)',
          letterSpacing: `${f.letterSpacingEm}em`,
          paddingLeft: `${f.letterSpacingEm}em`,
        }}
      >
        {relationship}
      </div>
    </div>
  );
}