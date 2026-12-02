/**
 * Monthsary — pure calendar maths, no I/O. Counted from the day you became
 * "us" (journey-config STARTED_ON). A start on the 31st lands on the last day
 * of shorter months (31 Jan → 28/29 Feb → 31 Mar), never skips a month.
 */

/** `iso` + `n` calendar months, the day clamped to that month's last day. */
export function addMonthsISO(iso: string, n: number): string {
  const y = +iso.slice(0, 4);
  const m = +iso.slice(5, 7) - 1 + n;
  const d = +iso.slice(8, 10);
  const ty = y + Math.floor(m / 12);
  const tm = ((m % 12) + 12) % 12;
  const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  return `${ty}-${String(tm + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

function daysBetween(a: string, b: string): number {
  const t = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  return Math.round((t(b) - t(a)) / 86_400_000);
}

export type MonthsaryState = {
  /** Whole months completed as of today (0 before the first monthsary). */
  months: number;
  /** The date of the latest monthsary reached (null if none yet). */
  lastDate: string | null;
  /** Days since that monthsary — 0 means today is the day. */
  daysSince: number | null;
  next: { n: number; date: string; daysUntil: number };
};

export function monthsaryState(start: string, today: string): MonthsaryState {
  let months = 0;
  while (addMonthsISO(start, months + 1) <= today) months++;
  const lastDate = months > 0 ? addMonthsISO(start, months) : null;
  const nextDate = addMonthsISO(start, months + 1);
  return {
    months,
    lastDate,
    daysSince: lastDate ? daysBetween(lastDate, today) : null,
    next: { n: months + 1, date: nextDate, daysUntil: daysBetween(today, nextDate) },
  };
}

/** Month N of us = [start + (N-1) months, start + N months). `to` is exclusive. */
export function monthWindow(start: string, n: number): { from: string; to: string } {
  return { from: addMonthsISO(start, n - 1), to: addMonthsISO(start, n) };
}

/** "1 bulan", "1 tahun", "1 tahun 2 bulan". */
export function monthsLabel(n: number): string {
  const y = Math.floor(n / 12);
  const m = n % 12;
  return [y ? `${y} tahun` : "", m ? `${m} bulan` : ""].filter(Boolean).join(" ") || "0 bulan";
}

/** Home card window: the day itself and the two days after. */
export const CELEBRATE_DAYS = 3;
