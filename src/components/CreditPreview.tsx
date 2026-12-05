import type { ComponentType } from 'react';
import { Player } from '@remotion/player';
import { CreditComposition, type CreditCompositionProps } from '../compositions/credit-comp';
import { FPS, HEIGHT, WIDTH } from '../data/schema';

// La composición usa una interfaz de props; el Player pide Record<string, unknown>.
const PreviewComponent = CreditComposition as unknown as ComponentType<Record<string, unknown>>;

type CreditPreviewProps = CreditCompositionProps;

export function CreditPreview({
  template,
  name,
  relationship,
  duration,
  textColor,
  nameFontFamily,
  relationshipFontFamily,
}: CreditPreviewProps) {
  const durationInFrames = Math.max(1, Math.round(duration * FPS));

  return (
    <div className="credit-preview">
      <Player
        component={PreviewComponent}
        inputProps={{
          template,
          name,
          relationship,
          duration,
          textColor,
          nameFontFamily,
          relationshipFontFamily,
        }}
        durationInFrames={durationInFrames}
        fps={FPS}
        compositionWidth={WIDTH}
        compositionHeight={HEIGHT}
        style={{ width: '100%' }}
        controls
        loop
        acknowledgeRemotionLicense
      />
    </div>
  );
}
