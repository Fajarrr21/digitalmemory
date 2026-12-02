import { localDateISO } from "@/lib/date";

/** Sekilas — pure rules, shared by the page, the overlay and the server actions. */

export const CAPTION_MAX = 80;

export type GlimpseLike = {
  id: string;
  sender_id: string;
  recipient_id: string;
  created_at: string;
  seen_at: string | null;
};

/** Trimmed caption or null; an error message when it's too long. */
export function cleanCaption(raw: unknown): { caption: string | null } | { error: string } {
  const c = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (c.length > CAPTION_MAX) return { error: `Caption maksimal ${CAPTION_MAX} huruf.` };
  return { caption: c || null };
}

/** A path the sender may point a glimpse at: their own glimpse folder, nothing sneaky. */
export function isOwnGlimpsePath(path: string, spaceId: string, userId: string): boolean {
  return path.startsWith(`${spaceId}/${userId}/glimpse/`) && !path.includes("..") && !path.includes("//");
}

/** Newest first, ties broken by id so the order is stable. */
export function newestFirst<T extends GlimpseLike>(rows: T[]): T[] {
  return [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
}

/** The newest glimpse sent TO me that I haven't seen yet (the one that pops up). */
export function newestUnseen<T extends GlimpseLike>(rows: T[], me: string): T | null {
  return newestFirst(rows).find((g) => g.recipient_id === me && !g.seen_at) ?? null;
}

/** History grouped by MY local day, newest day first. */
export function groupByDay<T extends GlimpseLike>(rows: T[], timezone: string | null): { day: string; items: T[] }[] {
  const out: { day: string; items: T[] }[] = [];
  for (const g of newestFirst(rows)) {
    const day = localDateISO(timezone, new Date(g.created_at));
    const last = out[out.length - 1];
    if (last?.day === day) last.items.push(g);
    else out.push({ day, items: [g] });
  }
  return out;
}
