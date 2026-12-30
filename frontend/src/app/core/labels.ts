import type { CardPlan, Confidence, Difficulty, MistakeReason, QuestionType } from './models';

export const TYPE_LABELS: Record<QuestionType, string> = {
  THEORETICAL: 'Teórica',
  PRACTICAL: 'Práctica',
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  EASY: 'Fácil',
  MEDIUM: 'Media',
  HARD: 'Difícil',
};

export const CONFIDENCE_LABELS: Record<Confidence, string> = {
  SURE: 'Seguro',
  UNSURE: 'Dudo',
  GUESS: 'Al azar',
};

export const MISTAKE_LABELS: Record<MistakeReason, string> = {
  UNKNOWN: 'No lo sabía',
  MISREAD: 'Leí mal',
  CONFUSED: 'Confundí conceptos',
};

/** "A", "B", "C"… for the option at the given position. */
export function optionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

export function plural(count: number, one: string, many: string): string {
  return `${count.toLocaleString('es-ES')} ${count === 1 ? one : many}`;
}

/** "8 por repasar y 10 nuevas". Empty when there is nothing left. */
export function cardPlanLabel({ due, fresh }: Pick<CardPlan, 'due' | 'fresh'>): string {
  return [
    ...(due > 0 ? [`${due} por repasar`] : []),
    ...(fresh > 0 ? [plural(fresh, 'nueva', 'nuevas')] : []),
  ].join(' y ');
}

/** Whole percentage, or null when there is nothing to divide by. */
export function percent(part: number, total: number): number | null {
  return total === 0 ? null : Math.round((part / total) * 100);
}

/** "1 h 05 min", "12 min" or "40 s". */
export function formatDuration(milliseconds: number): string {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

/** "1:05:09" or "12:40", for running clocks. */
export function formatClock(milliseconds: number): string {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  const pad = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const rest = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
}

/** How a wrong answer is penalised, in words. */
export function penaltyLabel(numerator: number, denominator: number): string {
  if (numerator === 0) return 'Los errores no restan';
  if (numerator === denominator) return 'Cada error resta un acierto';
  return `Cada error resta ${numerator}/${denominator} de un acierto`;
}
