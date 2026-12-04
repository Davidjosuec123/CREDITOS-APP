import type { TemplateId } from '../data/schema';
import { getTemplate } from '../templates/registry';
import { WIDTH, HEIGHT, FPS } from '../data/schema';

export const MAX_DURATION_SECONDS = 8;
export const MAX_FRAMES = MAX_DURATION_SECONDS * FPS;

export interface CreditCompositionProps {
  template: TemplateId;
  name: string;
  relationship: string;
  duration: number;
}

export function CreditComposition(props: Record<string, unknown>) {
  const { template, name, relationship, duration } = props as unknown as CreditCompositionProps;
  const Template = getTemplate(template)?.component;

  if (!Template) {
    return null;
  }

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
      />
    </div>
  );
}
