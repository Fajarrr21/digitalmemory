/** Our Little Universe — pure helpers for the gallery, timeline and detail page. */

export type MemoryLike = {
  id: string;
  title: string;
  description: string | null;
  memory_date: string | null;
  media: { type: string }[];
};

export type CardShape = "multi" | "single" | "text";

/** How a memory looks in the gallery, decided only by what it actually has. */
export function cardShape(m: Pick<MemoryLike, "media">): CardShape {
  const n = m.media.length;
  return n >= 2 ? "multi" : n === 1 ? "single" : "text";
}

export function memoryStats(list: MemoryLike[]) {
  const dates = list.map((m) => m.memory_date).filter((d): d is string => !!d).sort();
  return {
    memories: list.length,
    photos: list.reduce((n, m) => n + m.media.length, 0),
    firstDate: dates[0] ?? null,
  };
}

/** Chronological order: dated ascending, then undated (input order kept). */
export function chronological<T extends MemoryLike>(list: T[]): T[] {
  return list
    .map((m, i) => ({ m, i }))
    .sort((a, b) => {
      const x = a.m.memory_date;
      const y = b.m.memory_date;
      if (x && y) return x < y ? -1 : x > y ? 1 : a.i - b.i;
      if (x) return -1;
      if (y) return 1;
      return a.i - b.i;
    })
    .map(({ m }) => m);
}

/** Prev/next in the same order the timeline reads. */
export function neighbors<T extends MemoryLike>(list: T[], id: string) {
  const ordered = chronological(list);
  const i = ordered.findIndex((m) => m.id === id);
  if (i < 0) return { prev: null, next: null };
  return { prev: ordered[i - 1] ?? null, next: ordered[i + 1] ?? null };
}

export type MonthGroup<T> = { month: number; items: T[] };
export type YearGroup<T> = { year: number; months: MonthGroup<T>[] };

/** Year → month buckets (ascending); undated ones are returned apart. */
export function groupByYearMonth<T extends MemoryLike>(list: T[]) {
  const years: YearGroup<T>[] = [];
  const undated: T[] = [];
  for (const m of chronological(list)) {
    if (!m.memory_date) {
      undated.push(m);
      continue;
    }
    const year = Number(m.memory_date.slice(0, 4));
    const month = Number(m.memory_date.slice(5, 7));
    let y = years[years.length - 1];
    if (!y || y.year !== year) years.push((y = { year, months: [] }));
    let mo = y.months[y.months.length - 1];
    if (!mo || mo.month !== month) y.months.push((mo = { month, items: [] }));
    mo.items.push(m);
  }
  return { years, undated };
}

/** Gallery search (title + description) and sort; undated always last. */
export function filterSort<T extends MemoryLike>(list: T[], query: string, order: "newest" | "oldest"): T[] {
  const q = query.trim().toLowerCase();
  const hits = q
    ? list.filter((m) => `${m.title}\n${m.description ?? ""}`.toLowerCase().includes(q))
    : list;
  const asc = chronological(hits);
  if (order === "oldest") return asc;
  const dated = asc.filter((m) => m.memory_date).reverse();
  return [...dated, ...asc.filter((m) => !m.memory_date)];
}

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
export const monthName = (m: number) => MONTHS[m - 1] ?? "";
