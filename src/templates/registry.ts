import type { TemplateId, EventType, TemplateProps } from '../data/schema';
import { TEMPLATE_DEFAULT_TEXT_COLOR } from '../data/colors';
import { XVRoseGold } from './xv-rose-gold';
import { WeddingClassic } from './wedding-classic';

export interface TemplateDefinition {
  id: TemplateId;
  label: string;
  eventType: EventType;
  component: React.FC<TemplateProps>;
  /** Color de texto por defecto de la plantilla ("Restaurar color original"). */
  defaultTextColor: string;
}

export const TEMPLATES: Record<TemplateId, TemplateDefinition> = {
  'xv-rose-gold': {
    id: 'xv-rose-gold',
    label: 'Rose Gold',
    eventType: 'xv',
    component: XVRoseGold,
    defaultTextColor: TEMPLATE_DEFAULT_TEXT_COLOR['xv-rose-gold'],
  },
  'wedding-classic': {
    id: 'wedding-classic',
    label: 'Classic',
    eventType: 'wedding',
    component: WeddingClassic,
    defaultTextColor: TEMPLATE_DEFAULT_TEXT_COLOR['wedding-classic'],
  },
};

export function getTemplate(id: TemplateId): TemplateDefinition | undefined {
  return TEMPLATES[id];
}

export function templatesForEventType(type: EventType): TemplateDefinition[] {
  return Object.values(TEMPLATES).filter((t) => t.eventType === type);
}

export function defaultTemplateForEventType(type: EventType): TemplateId {
  return templatesForEventType(type)[0]?.id ?? 'xv-rose-gold';
}
