import { registerRoot, Composition } from 'remotion';
import { CreditComposition, MAX_FRAMES } from './compositions/credit-comp';
import { FPS, WIDTH, HEIGHT, DEFAULT_DURATION } from './data/schema';

const DEFAULT_PROPS = {
  template: 'xv-rose-gold' as const,
  name: 'MARÍA FERNANDA',
  relationship: 'SUS PADRES',
  duration: DEFAULT_DURATION,
};

const Root = () => (
  <Composition
    id="Credit"
    component={CreditComposition as unknown as React.ComponentType<Record<string, unknown>>}
    durationInFrames={MAX_FRAMES}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
    defaultProps={DEFAULT_PROPS}
    calculateMetadata={({ props }) => {
      // La composición dura exactamente lo que dura el crédito: evita renderizar
      // 8 s y recortar después, y mantiene sincronizados frame y duración.
      const seconds = Number(props.duration);
      const duration = Number.isFinite(seconds) && seconds > 0 ? seconds : DEFAULT_DURATION;
      return { durationInFrames: Math.max(1, Math.round(duration * FPS)) };
    }}
  />
);

registerRoot(Root);

export { CreditComposition };
export type { CreditCompositionProps } from './compositions/credit-comp';
