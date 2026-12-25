/**
 * our year in moments. ♡ — pure rules, no I/O (unit-tested).
 *
 * The year boundary is Asia/Jakarta for both of you, half-open:
 * [YYYY-01-01, (YYYY+1)-01-01). The edition opens on 25 Dec ("live" — numbers
 * keep moving), and from 1 Jan it is final: numbers frozen as a snapshot.
 */

export const WRAPPED_TZ = "Asia/Jakarta";
export const OPENS_ON = "12-25";
/** Home shows a teaser from this day, and the "final edition" card for this long into January. */
const TEASER_FROM = "12-01";
const FINAL_CARD_UNTIL = "01-14";

export type WrappedPhase = "upcoming" | "live" | "final";

export function wrappedPhase(year: number, today: string): WrappedPhase {
  if (today < `${year}-${OPENS_ON}`) return "upcoming";
  if (today < `${year + 1}-01-01`) return "live";
  return "final";
}

/**
 * The part of `year` that belongs to "us": from 1 Jan, or from the day we
 * started if that's later. Null when we hadn't started yet that year.
 */
export function yearWindow(year: number, startedOn: string | null): { from: string; to: string } | null {
  const to = `${year + 1}-01-01`;
  const jan = `${year}-01-01`;
  const from = startedOn && startedOn > jan ? startedOn : jan;
  return from < to ? { from, to } : null;
}

/** Editions that can be opened today (live or final), newest first. */
export function openableYears(startedOn: string, today: string): number[] {
  const first = +startedOn.slice(0, 4);
  const out: number[] = [];
  for (let y = +today.slice(0, 4); y >= first; y--) {
    if (wrappedPhase(y, today) !== "upcoming") out.push(y);
  }
  return out;
}

export type HomeWrapped =
  | { kind: "teaser"; year: number; daysUntil: number }
  | { kind: "live"; year: number }
  | { kind: "final"; year: number };

/** What the Home card should say today, if anything. */
export function homeWrapped(today: string, startedOn: string): HomeWrapped | null {
  const y = +today.slice(0, 4);
  const md = today.slice(5);
  if (md <= FINAL_CARD_UNTIL && yearWindow(y - 1, startedOn)) return { kind: "final", year: y - 1 };
  if (!yearWindow(y, startedOn) || md < TEASER_FROM) return null;
  if (md >= OPENS_ON) return { kind: "live", year: y };
  return { kind: "teaser", year: y, daysUntil: dayDiff(today, `${y}-${OPENS_ON}`) };
}

function dayDiff(a: string, b: string): number {
  const t = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  return Math.round((t(b) - t(a)) / 86_400_000);
}

/** "YYYY-MM" for every month touched by [from, to). */
export function monthsIn(from: string, to: string): string[] {
  const out: string[] = [];
  let y = +from.slice(0, 4);
  let m = +from.slice(5, 7);
  while (`${y}-${String(m).padStart(2, "0")}-01` < to) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    if (++m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
}

// ---------------------------------------------------------------- numbers --

export const STAT_KEYS = [
  "days",
  "letters",
  "memories",
  "photos",
  "glimpses",
  "ratings",
  "activities",
  "watch",
  "photobooth",
  "songs",
] as const;
export type StatKey = (typeof STAT_KEYS)[number];

export const PERSON_KEYS = ["letters", "memories", "photos", "glimpses", "ratings", "activities"] as const;
export type PersonKey = (typeof PERSON_KEYS)[number];

export const MONTH_KEYS = ["days", "letters", "memories", "photos", "ratings"] as const;
export type MonthKey = (typeof MONTH_KEYS)[number];

/** One counted thing: who made it (null = both of us) and its local date. */
export type Tally = { by: string | null; date: string };

export type Sources = Record<Exclude<StatKey, "days">, Tally[]> & {
  /** One row per (person, day) they opened the app. */
  presence: { by: string; date: string }[];
};

export type Snapshot = {
  stats: Record<StatKey, number>;
  people: Record<string, Record<PersonKey, number>>;
  months: { month: string; counts: Record<MonthKey, number> }[];
};

const zero = <K extends string>(keys: readonly K[]) =>
  Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;

/**
 * Sources → the numbers. Only rows inside [from, to) count. A "day" is a day
 * BOTH members showed up (the flame's rule). Each source row is counted once,
 * in exactly one bucket — nothing is added twice.
 */
export function tally(src: Sources, members: string[], from: string, to: string): Snapshot {
  const inside = (d: string) => d >= from && d < to;
  const months = monthsIn(from, to);
  const monthOf = (d: string) => d.slice(0, 7);

  const byDay = new Map<string, Set<string>>();
  for (const p of src.presence) {
    if (!inside(p.date) || !members.includes(p.by)) continue;
    const s = byDay.get(p.date) ?? new Set<string>();
    s.add(p.by);
    byDay.set(p.date, s);
  }
  const bothDays = [...byDay.entries()]
    .filter(([, s]) => members.length > 0 && members.every((m) => s.has(m)))
    .map(([d]) => d);

  const stats = zero(STAT_KEYS);
  stats.days = bothDays.length;
  const people: Snapshot["people"] = Object.fromEntries(members.map((m) => [m, zero(PERSON_KEYS)]));
  const perMonth = new Map(months.map((m) => [m, zero(MONTH_KEYS)]));
  for (const d of bothDays) perMonth.get(monthOf(d))!.days++;

  for (const key of STAT_KEYS) {
    if (key === "days") continue;
    for (const row of src[key]) {
      if (!inside(row.date)) continue;
      stats[key]++;
      if (row.by && people[row.by] && (PERSON_KEYS as readonly string[]).includes(key)) {
        people[row.by][key as PersonKey]++;
      }
      const mc = perMonth.get(monthOf(row.date));
      if (mc && (MONTH_KEYS as readonly string[]).includes(key)) mc[key as MonthKey]++;
    }
  }

  return { stats, people, months: months.map((month) => ({ month, counts: perMonth.get(month)! })) };
}

/** A frozen snapshot read back from the DB — anything malformed reads as null. */
export function readSnapshot(raw: unknown): Snapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<Snapshot>;
  if (!s.stats || !s.people || !Array.isArray(s.months)) return null;
  return s as Snapshot;
}

// ---------------------------------------------------------------- details --

/** Most-repeated labels (case/space-insensitive), ties in first-seen order. */
export function topCounts(labels: (string | null | undefined)[], n: number): { label: string; count: number }[] {
  const seen = new Map<string, { label: string; count: number; at: number }>();
  labels.forEach((raw, i) => {
    const label = raw?.trim();
    if (!label) return;
    const key = label.toLowerCase().replace(/\s+/g, " ");
    const cur = seen.get(key);
    if (cur) cur.count++;
    else seen.set(key, { label, count: 1, at: i });
  });
  return [...seen.values()]
    .sort((a, b) => b.count - a.count || a.at - b.at)
    .slice(0, n)
    .map(({ label, count }) => ({ label, count }));
}

const squash = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

/** A picked quote must really be a piece of the text it claims to come from. */
export function isQuoteOf(quote: string, source: string): boolean {
  const q = squash(quote);
  return q.length >= 3 && squash(source).includes(q);
}

// ---------------------------------------------------------------- pages --

export const PAGES = [
  "cover",
  "numbers",
  "moments",
  "months",
  "details",
  "words",
  "firsts",
  "people",
  "chapter",
  "reflect",
  "next",
  "final",
] as const;
export type PageKey = (typeof PAGES)[number];

/** Where to start: from the top once finished, else where you left off. */
export function resumePage(lastPage: number | null | undefined, completed: boolean): number {
  if (completed || !lastPage) return 0;
  return Math.min(Math.max(0, Math.floor(lastPage)), PAGES.length - 1);
}
