const DAY_MS = 86_400_000;

/** The calendar day in the given time zone, as midnight UTC. */
export function calendarDay(now: Date, timeZone: string): Date {
  // Swedish dates are written as YYYY-MM-DD.
  return new Date(new Intl.DateTimeFormat('sv', { timeZone }).format(now));
}

/** Whole days from one calendar day to another. */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

/** A calendar day as YYYY-MM-DD. */
export function formatDay(day: Date): string {
  return day.toISOString().slice(0, 10);
}

export function addDays(day: Date, days: number): Date {
  return new Date(day.getTime() + days * DAY_MS);
}
