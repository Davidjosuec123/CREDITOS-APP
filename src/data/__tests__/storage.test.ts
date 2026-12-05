import { describe, expect, it } from 'vitest';
import { loadEventFromText } from '../storage';

const baseEvent = {
  id: 'e1',
  name: 'Prueba',
  type: 'xv',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  credits: [
    {
      id: 'c1',
      name: 'ANA',
      relationship: 'MADRE',
      template: 'xv-rose-gold',
      duration: 5,
      order: 0,
    },
  ],
};

describe('loadEventFromText: color del proyecto', () => {
  it('adopta el color por crédito de proyectos antiguos', () => {
    const legacy = {
      ...baseEvent,
      credits: [{ ...baseEvent.credits[0], textColor: '#CEF3FF' }],
    };
    const event = loadEventFromText(JSON.stringify(legacy));
    expect(event?.textColor).toBe('#CEF3FF');
  });

  it('respeta el color del proyecto si ya existe', () => {
    const withProjectColor = {
      ...baseEvent,
      textColor: '#420000',
      credits: [{ ...baseEvent.credits[0], textColor: '#CEF3FF' }],
    };
    const event = loadEventFromText(JSON.stringify(withProjectColor));
    expect(event?.textColor).toBe('#420000');
  });

  it('devuelve null para JSON inválido', () => {
    expect(loadEventFromText('no es json')).toBeNull();
  });
});
