export type { AIProvider, AIProviderConfig, ParsedCredit, ParseResult } from './ai-providers';
export { parseWithAI, PROVIDER_LABELS, PROVIDER_REQUIRES_KEY } from './ai-providers';

export interface ParsedCreditLegacy {
  name: string;
  relationship: string;
  template: 'xv-rose-gold' | 'wedding-classic';
  duration: number;
}
