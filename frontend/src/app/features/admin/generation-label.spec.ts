import type { Generation } from '../../core/models';
import { generationLabel } from './generation-label';

const generation = (changes: Partial<Generation>): Generation => ({
  batchId: 'b',
  requested: 20,
  created: 18,
  discarded: {},
  jobs: 2,
  finished: 2,
  active: false,
  running: false,
  failed: 0,
  canceled: 0,
  error: null,
  ...changes,
});

describe('generationLabel', () => {
  it('explains what was saved and what was not', () => {
    expect(generationLabel(generation({}))).toBe('18 preguntas guardadas de 20.');
    expect(generationLabel(generation({ discarded: { DUPLICATE: 1, SECOND_PASS: 2 } }))).toBe(
      '18 preguntas guardadas de 20. Descartadas: 2 sin una única respuesta clara al comprobarlas, 1 repetida.',
    );
    expect(generationLabel(generation({ created: 1, failed: 1 }))).toBe(
      '1 pregunta guardada de 20. Han fallado 1 de 2 partes.',
    );
  });
});
