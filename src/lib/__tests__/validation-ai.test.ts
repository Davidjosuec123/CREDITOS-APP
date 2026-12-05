import { describe, it, expect } from 'vitest';
import {
  buildValidationPrompt,
  parseValidationResponse,
  type ValidationAIRequest,
} from '../validation-ai';

const request: ValidationAIRequest = {
  kind: 'spelling',
  name: 'Carlo Gómez',
  relationship: 'Chambelanes',
  message: 'Nombres muy parecidos',
  projectNames: ['Carla Gómez', 'Carlo Gómez'],
};

describe('buildValidationPrompt', () => {
  it('incluye el caso, los datos y las reglas de no inventar', () => {
    const prompt = buildValidationPrompt(request);
    expect(prompt).toContain('Carlo Gómez');
    expect(prompt).toContain('Chambelanes');
    expect(prompt).toContain('No inventes nombres');
    expect(prompt).toContain('confidence');
  });

  it('incluye el catálogo de funciones solo para funciones desconocidas', () => {
    const functions = buildValidationPrompt({ ...request, kind: 'unknown_function' });
    expect(functions).toContain('Funciones conocidas');
    expect(functions).toContain('Corona');

    const spelling = buildValidationPrompt({ ...request, kind: 'spelling' });
    expect(spelling).not.toContain('Funciones conocidas');
  });
});

describe('parseValidationResponse', () => {
  it('parsea JSON válido y conserva la propuesta', () => {
    const raw = JSON.stringify({
      suggestion: '¿Quisiste escribir "Carla Gómez"?',
      confidence: 'medium',
      rationale: 'Solo cambia una letra.',
      proposed: { name: 'Carla Gómez' },
    });
    const result = parseValidationResponse('spelling', raw, request);
    expect(result.suggestion).toContain('Carla Gómez');
    expect(result.confidence).toBe('medium');
    expect(result.proposed).toEqual({ name: 'Carla Gómez' });
  });

  it('extrae el objeto aunque venga dentro de markdown', () => {
    const raw = '```json\n' + JSON.stringify({
      suggestion: 'Usar "Padrino de Corona"',
      confidence: 'high',
    }) + '\n```';
    const result = parseValidationResponse('unknown_function', raw, {
      ...request,
      kind: 'unknown_function',
    });
    expect(result.confidence).toBe('high');
    expect(result.suggestion).toContain('Corona');
  });

  it('si la respuesta no es JSON devuelve texto sin propuesta y confianza baja', () => {
    const result = parseValidationResponse('spelling', 'parece que es Carla', request);
    expect(result.suggestion).toBe('parece que es Carla');
    expect(result.confidence).toBe('low');
    expect(result.proposed).toBeUndefined();
  });

  it('descarta una propuesta de nombre que agrega o quita personas', () => {
    const raw = JSON.stringify({
      suggestion: 'Unir a dos personas',
      confidence: 'high',
      proposed: { name: 'Carla Gómez, Carlo Gómez' },
    });
    const result = parseValidationResponse('spelling', raw, request);
    expect(result.proposed).toBeUndefined();
  });

  it('acepta una corrección de nombre que conserva la cantidad de personas', () => {
    const raw = JSON.stringify({
      suggestion: 'Corregir el apellido',
      confidence: 'medium',
      proposed: { name: 'Carlos Gómez' },
    });
    const result = parseValidationResponse('spelling', raw, request);
    expect(result.proposed).toEqual({ name: 'Carlos Gómez' });
  });

  it('para ortografía ignora propuestas que no corrigen el nombre', () => {
    const raw = JSON.stringify({
      suggestion: 'Cambiar categoría',
      proposed: { relationship: 'Padrinos' },
    });
    const result = parseValidationResponse('spelling', raw, request);
    expect(result.proposed).toBeUndefined();
  });
});
