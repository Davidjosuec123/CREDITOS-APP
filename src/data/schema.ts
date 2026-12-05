export type EventType = 'xv' | 'wedding';
export type TemplateId = 'xv-rose-gold' | 'wedding-classic';
/** Género de la persona del crédito. Si falta, es ambiguo y debe revisarse. */
export type Gender = 'male' | 'female';

export interface Credit {
  id: string;
  name: string;
  relationship: string;
  role?: string;
  gender?: Gender;
  template: TemplateId;
  duration: number; // seconds (min 4, max 8)
  order: number;
  outputPath?: string;
  hasSurname?: boolean;
}

export interface Event {
  id: string;
  name: string;
  type: EventType;
  createdAt: string;
  updatedAt: string;
  credits: Credit[];
  /** Color sólido del texto para todos los créditos (#RRGGBB). Si falta, se usa el de la plantilla. */
  textColor?: string;
  /** Pila CSS de la fuente de los nombres. Si falta, se usa Trajan Pro. */
  nameFontFamily?: string;
  /** Pila CSS de la fuente de las categorías. Si falta, se usa Lato. */
  relationshipFontFamily?: string;
}

export interface TemplateProps {
  name: string;
  relationship: string;
  duration: number; // seconds
  width: number;
  height: number;
  opacity: number; // 0..1 from LUTBezier curve
  blur: number; // px (0-10) from Blur curve
  letterSpacingEm: number; // em units for CSS letter-spacing
  scale: number; // 1..1.06 zoom after Fade On
  textColor: string; // #RRGGBB del texto
  /** Tamaño del nombre calculado por Auto-Fit. Si falta, usa NAME_FONT_SIZE. */
  nameFontSize?: number;
  /** Tamaño del subtítulo calculado por Auto-Fit. Si falta, usa RELATIONSHIP_FONT_SIZE. */
  relationshipFontSize?: number;
  /** Pila CSS de la fuente de los nombres. Si falta, usa Trajan Pro. */
  nameFontFamily?: string;
  /** Pila CSS de la fuente de las categorías. Si falta, usa Lato. */
  relationshipFontFamily?: string;
}

export interface RenderJob {
  eventId: string;
  eventName: string;
  credit: Credit;
  outputPath: string;
}

export function newCredit(overrides: Partial<Credit> = {}): Credit {
  return {
    id: crypto.randomUUID(),
    name: '',
    relationship: '',
    template: 'xv-rose-gold',
    duration: 5,
    order: 0,
    ...overrides,
  };
}

export function newEvent(overrides: Partial<Event> = {}): Event {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    name: '',
    type: 'xv',
    createdAt: now,
    updatedAt: now,
    credits: [],
    ...overrides,
  };
}

export function eventSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    || 'event';
}

export const DEFAULT_DURATION = 5;
export const MIN_DURATION = 4;
export const MAX_DURATION = 8;
export const MAX_PERSONS_PER_VIDEO = 8;
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
/** Tamaños base de la tipografía antes del Auto-Fit. */
export const NAME_FONT_SIZE = 56;
export const RELATIONSHIP_FONT_SIZE = 26;

export const TEMPLATE_LABELS: Record<TemplateId, string> = {
  'xv-rose-gold': 'Rose Gold (XV)',
  'wedding-classic': 'Classic (Wedding)',
};

export const TEMPLATES_BY_EVENT: Record<EventType, TemplateId[]> = {
  xv: ['xv-rose-gold'],
  wedding: ['wedding-classic'],
};
