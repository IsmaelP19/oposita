import { plural } from '../../core/labels';
import type { DiscardReason, Generation } from '../../core/models';

const REASONS: Record<DiscardReason, [one: string, many: string]> = {
  QUOTE_NOT_FOUND: ['con una cita que no está en el texto', 'con citas que no están en el texto'],
  SECOND_PASS: [
    'sin una única respuesta clara al comprobarla',
    'sin una única respuesta clara al comprobarlas',
  ],
  LENGTH: [
    'con la respuesta correcta mucho más larga que las demás',
    'con la respuesta correcta mucho más larga que las demás',
  ],
  DUPLICATE: ['repetida', 'repetidas'],
  FORMAT: ['mal formada', 'mal formadas'],
};

/** What happened with the last request, in one or two sentences. */
export function generationLabel(generation: Generation): string {
  const { created, requested, discarded, failed, canceled, jobs } = generation;
  const parts = [`${plural(created, 'pregunta guardada', 'preguntas guardadas')} de ${requested}.`];
  const reasons = (Object.keys(REASONS) as DiscardReason[]).flatMap((reason) => {
    const amount = discarded[reason] ?? 0;
    return amount > 0 ? [`${amount} ${REASONS[reason][amount === 1 ? 0 : 1]}`] : [];
  });
  if (reasons.length > 0) parts.push(`Descartadas: ${reasons.join(', ')}.`);
  if (failed > 0) {
    parts.push(
      jobs === 1 ? 'No se ha podido terminar.' : `Han fallado ${failed} de ${jobs} partes.`,
    );
  }
  if (canceled > 0) parts.push('La has cancelado antes de terminar.');
  return parts.join(' ');
}
