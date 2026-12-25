import { formatClock, formatDuration, optionLetter, penaltyLabel, percent, plural } from './labels';

describe('labels', () => {
  it('formats clocks and durations', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(-500)).toBe('00:00');
    expect(formatClock(760_999)).toBe('12:40');
    expect(formatClock(3_909_000)).toBe('1:05:09');
    expect(formatDuration(40_000)).toBe('40 s');
    expect(formatDuration(3_900_000)).toBe('1 h 05 min');
  });

  it('gives no percentage without data', () => {
    expect(percent(0, 0)).toBeNull();
    expect(percent(2, 3)).toBe(67);
  });

  it('names options, counts and penalties', () => {
    expect(optionLetter(2)).toBe('C');
    expect(plural(1, 'pregunta', 'preguntas')).toBe('1 pregunta');
    expect(plural(0, 'pregunta', 'preguntas')).toBe('0 preguntas');
    expect(penaltyLabel(0, 3)).toBe('Los errores no restan');
    expect(penaltyLabel(1, 3)).toContain('1/3');
  });
});
