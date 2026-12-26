const DAY_MS = 86_400_000;

/** The calendar day in the given time zone, as midnight UTC. */
export function calendarDay(now: Date, timeZone: string): Date {
  // Swedish dates are written as YYYY-MM-DD.
  return new Date(new Intl.DateTimeFormat('sv', { timeZone }).format(now));
}

export function addDays(day: Date, days: number): Date {
  return new Date(day.getTime() + days * DAY_MS);
}
