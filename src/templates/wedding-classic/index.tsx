import type { TemplateProps } from '../../data/schema';

export function WeddingClassic({ name, relationship, width, height, opacity, blur, letterSpacingEm, scale }: TemplateProps & { opacity: number; blur: number; letterSpacingEm: number }) {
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
        opacity: opacity,
        filter: blur > 0 ? `blur(${blur}px)` : 'none',
        transform: `scale(${scale})`,
        transformOrigin: 'center center',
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
          letterSpacing: `${letterSpacingEm}em`,
          paddingLeft: `${letterSpacingEm}em`,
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
          letterSpacing: `${letterSpacingEm}em`,
          paddingLeft: `${letterSpacingEm}em`,
        }}
      >
        {relationship}
      </div>
    </div>
  );
}