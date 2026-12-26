import { addDays, calendarDay } from './calendar.js';

describe('calendarDay', () => {
  it('uses the day of the time zone, not the UTC one', () => {
    const lateEvening = new Date('2026-12-31T23:30:00Z');
    expect(calendarDay(lateEvening, 'Europe/Madrid')).toEqual(
      new Date('2027-01-01'),
    );
    expect(calendarDay(lateEvening, 'UTC')).toEqual(new Date('2026-12-31'));
  });
});

describe('addDays', () => {
  it('crosses a clock change without moving the day', () => {
    expect(addDays(new Date('2027-03-27'), 3)).toEqual(new Date('2027-03-30'));
  });
});
