import type { TemplateProps } from '../../data/schema';
import { NAME_FONT_SIZE, RELATIONSHIP_FONT_SIZE } from '../../data/schema';
import {
  DEFAULT_NAME_FONT_FAMILY,
  DEFAULT_RELATIONSHIP_FONT_FAMILY,
} from '../../data/fonts';

export function WeddingClassic({ name, relationship, width, height, opacity, blur, letterSpacingEm, scale, textColor, nameFontSize, relationshipFontSize, nameFontFamily, relationshipFontFamily }: TemplateProps & { opacity: number; blur: number; letterSpacingEm: number }) {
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
        color: textColor,
        opacity: opacity,
        filter: blur > 0 ? `blur(${blur}px)` : 'none',
        transform: `scale(${scale})`,
        transformOrigin: 'center center',
      }}
    >
      <div
        style={{
          fontFamily: nameFontFamily ?? DEFAULT_NAME_FONT_FAMILY,
          fontSize: nameFontSize ?? NAME_FONT_SIZE,
          fontWeight: 400,
          color: textColor,
          textAlign: 'center',
          whiteSpace: 'nowrap',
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
          fontFamily: relationshipFontFamily ?? DEFAULT_RELATIONSHIP_FONT_FAMILY,
          fontSize: relationshipFontSize ?? RELATIONSHIP_FONT_SIZE,
          fontWeight: 400,
          fontStyle: 'italic',
          color: textColor,
          textAlign: 'center',
          whiteSpace: 'nowrap',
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