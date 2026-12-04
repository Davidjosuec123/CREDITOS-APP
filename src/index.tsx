import { registerRoot, Composition } from 'remotion';
import { CreditComposition, MAX_FRAMES } from './compositions/credit-comp';
import { FPS, WIDTH, HEIGHT } from './data/schema';

const Root = () => (
  <Composition
    id="Credit"
    component={CreditComposition}
    durationInFrames={MAX_FRAMES}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
  />
);

registerRoot(Root);

export { CreditComposition };
export type { CreditCompositionProps } from './compositions/credit-comp';
