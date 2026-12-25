import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { localDateISO, zonedDateTimeToUTC } from "@/lib/date";
import { getYearRoad, type Viewer } from "@/lib/journey/queries";
import type { Footprint } from "@/lib/journey/logic";
import type { WrappedHighlightType, WrappedReaction } from "@/lib/supabase/database.types";
import { STARTED_ON } from "@/app/(app)/journey/journey-config";
import {
  WRAPPED_TZ,
  readSnapshot,
  tally,
  topCounts,
  wrappedPhase,
  yearWindow,
  type Snapshot,
  type Sources,
  type WrappedPhase,
} from "./logic";

const LIMIT = 5000;

export function wrappedToday(): string {
  return localDateISO(WRAPPED_TZ);
}

/** Can this year be opened right now (live or final, and we existed)? */
export function openable(year: number): { from: string; to: string; phase: WrappedPhase } | null {
  if (!Number.isInteger(year)) return null;
  const win = yearWindow(year, STARTED_ON);
  const phase = wrappedPhase(year, wrappedToday());
  return win && phase !== "upcoming" ? { ...win, phase } : null;
}

// --------------------------------------------------------------- numbers --

/**
 * The year's numbers for the whole space — the same for both of you, so it
 * runs on the admin client with explicit share-safe filters: only things both
 * of you may see exist (shared activities, shared Meanwhile songs), and only
 * counts leave this function, never text.
 */
async function computeSnapshot(spaceId: string, members: string[], from: string, to: string): Promise<Snapshot> {
  const db = createAdminClient();
  const fromTs = zonedDateTimeToUTC(from, "00:00", WRAPPED_TZ);
  const toTs = zonedDateTimeToUTC(to, "00:00", WRAPPED_TZ);
  const day = (ts: string) => localDateISO(WRAPPED_TZ, new Date(ts));

  const [letters, memories, photos, glimpses, ratings, activities, watch, booths, songs, presence] =
    await Promise.all([
      db.from("direct_letters").select("sender_id, created_at, song_track_id")
        .eq("space_id", spaceId).gte("created_at", fromTs).lt("created_at", toTs).limit(LIMIT),
      db.from("our_memories").select("created_by, memory_date, created_at")
        .eq("space_id", spaceId).limit(LIMIT),
      db.from("media").select("owner_id, created_at, album_id, memory_id")
        .eq("space_id", spaceId).in("type", ["image", "video"])
        .or("album_id.not.is.null,memory_id.not.is.null")
        .gte("created_at", fromTs).lt("created_at", toTs).limit(LIMIT),
      db.from("glimpses").select("sender_id, created_at")
        .eq("space_id", spaceId).gte("created_at", fromTs).lt("created_at", toTs).limit(LIMIT),
      db.from("daily_ratings").select("user_id, rating_date")
        .eq("space_id", spaceId).gte("rating_date", from).lt("rating_date", to).limit(LIMIT),
      db.from("daily_activities").select("user_id, activity_date")
        .eq("space_id", spaceId).eq("visibility", "shared")
        .gte("activity_date", from).lt("activity_date", to).limit(LIMIT),
      db.from("watch_memories").select("watched_date")
        .eq("space_id", spaceId).gte("watched_date", from).lt("watched_date", to).limit(LIMIT),
      db.from("photobooth_sessions").select("updated_at")
        .eq("space_id", spaceId).eq("status", "completed")
        .gte("updated_at", fromTs).lt("updated_at", toTs).limit(LIMIT),
      db.from("meanwhile_moments").select("user_id, moment_date")
        .eq("space_id", spaceId).eq("shared", true).eq("category", "song")
        .gte("moment_date", from).lt("moment_date", to).limit(LIMIT),
      db.from("presence_days").select("user_id, day")
        .eq("space_id", spaceId).gte("day", from).lt("day", to).limit(LIMIT),
    ]);

  for (const r of [letters, memories, photos, glimpses, ratings, activities, watch, booths, songs, presence]) {
    if (r.error) throw new Error(`wrapped numbers: ${r.error.message}`);
  }

  const letterRows = letters.data ?? [];
  const src: Sources = {
    letters: letterRows.map((l) => ({ by: l.sender_id, date: day(l.created_at) })),
    memories: (memories.data ?? []).map((m) => ({ by: m.created_by, date: m.memory_date ?? day(m.created_at) })),
    photos: (photos.data ?? []).map((m) => ({ by: m.owner_id, date: day(m.created_at) })),
    glimpses: (glimpses.data ?? []).map((g) => ({ by: g.sender_id, date: day(g.created_at) })),
    ratings: (ratings.data ?? []).map((r) => ({ by: r.user_id, date: r.rating_date })),
    activities: (activities.data ?? []).map((a) => ({ by: a.user_id, date: a.activity_date })),
    watch: (watch.data ?? []).map((w) => ({ by: null, date: w.watched_date })),
    photobooth: (booths.data ?? []).map((b) => ({ by: null, date: day(b.updated_at) })),
    songs: [
      ...letterRows.filter((l) => l.song_track_id).map((l) => ({ by: l.sender_id, date: day(l.created_at) })),
      ...(songs.data ?? []).map((s) => ({ by: s.user_id, date: s.moment_date })),
    ],
    presence: (presence.data ?? []).map((p) => ({ by: p.user_id, date: p.day })),
  };
  return tally(src, members, from, to);
}

async function spaceMembers(spaceId: string): Promise<string[]> {
  const { data } = await createAdminClient().from("space_members").select("user_id").eq("space_id", spaceId);
  return (data ?? []).map((m) => m.user_id).sort();
}

export type Edition = { id: string; status: string; snapshot: Snapshot | null };

/**
 * The edition row for (space, year), created on first open. Once the year is
 * over its numbers are frozen exactly once (`where status <> 'finalized'`), so
 * a late edit to an old letter never changes a finished year.
 * Callers must have checked membership + `openable(year)` first.
 */
export async function ensureEdition(spaceId: string, year: number): Promise<Edition> {
  const db = createAdminClient();
  const now = new Date().toISOString();
  await db
    .from("annual_wrapped")
    .upsert({ space_id: spaceId, year, status: "live", opened_at: now }, { onConflict: "space_id,year", ignoreDuplicates: true });
  const { data, error } = await db
    .from("annual_wrapped")
    .select("id, status, snapshot")
    .eq("space_id", spaceId)
    .eq("year", year)
    .single();
  if (error || !data) throw new Error(`wrapped edition: ${error?.message ?? "missing"}`);

  if (data.status !== "finalized" && wrappedPhase(year, wrappedToday()) === "final") {
    const win = yearWindow(year, STARTED_ON);
    if (win) {
      const snapshot = await computeSnapshot(spaceId, await spaceMembers(spaceId), win.from, win.to);
      const { data: done } = await db
        .from("annual_wrapped")
        .update({ status: "finalized", finalized_at: now, snapshot, updated_at: now })
        .eq("id", data.id)
        .neq("status", "finalized")
        .select("id, status, snapshot")
        .maybeSingle();
      if (done) return { id: done.id, status: done.status, snapshot: readSnapshot(done.snapshot) };
      const { data: again } = await db.from("annual_wrapped").select("id, status, snapshot").eq("id", data.id).single();
      if (again) return { id: again.id, status: again.status, snapshot: readSnapshot(again.snapshot) };
    }
  }
  return { id: data.id, status: data.status, snapshot: readSnapshot(data.snapshot) };
}

/** Cron: freeze last year's edition for every space (safe to repeat). */
export async function finalizeDueEditions(): Promise<number> {
  const today = wrappedToday();
  const year = +today.slice(0, 4) - 1;
  if (!yearWindow(year, STARTED_ON)) return 0;
  const { data } = await createAdminClient().from("spaces").select("id").limit(50);
  let n = 0;
  for (const s of data ?? []) {
    const e = await ensureEdition(s.id, year);
    if (e.status === "finalized") n++;
  }
  return n;
}

// ---------------------------------------------------------------- the story --

export type Highlight = {
  id: string;
  type: WrappedHighlightType;
  by: string;
  sourceId: string | null;
  title: string | null;
  date: string | null;
  quote: string | null;
  /** The footprint it points at, as the viewer may see it (null = custom / gone). */
  footprint: Footprint | null;
};

export type QuoteSource = { id: string; title: string; date: string; sentences: string[] };

export type WrappedData = {
  year: number;
  phase: WrappedPhase;
  editable: boolean;
  window: { from: string; to: string };
  me: { id: string; name: string };
  partner: { id: string; name: string } | null;
  snapshot: Snapshot;
  road: Footprint[];
  featuredMemoryId: string | null;
  highlights: Highlight[];
  quoteSources: QuoteSource[];
  details: {
    songs: { label: string; count: number }[];
    watched: string[];
    knowings: { emoji: string | null; label: string; mine: boolean }[];
  };
  responses: {
    mine: Record<string, { answer: string; shared: boolean }>;
    partner: Record<string, string>;
  };
  reactions: { mine: Record<string, WrappedReaction>; partner: Record<string, WrappedReaction> };
  view: { lastPage: number; completed: boolean };
};

const SENTENCE = /(?<=[.!?…])\s+|\n+/;
const sentencesOf = (text: string | null | undefined) =>
  (text ?? "")
    .split(SENTENCE)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12 && s.length <= 300)
    .slice(0, 8);

/**
 * Text a quote may come from: letters that have been OPENED (so the recipient
 * has read them too) and memories (both members read those). Viewer's RLS.
 */
export async function quoteSources(spaceId: string, from: string, to: string): Promise<QuoteSource[]> {
  const supabase = await createClient();
  const fromTs = zonedDateTimeToUTC(from, "00:00", WRAPPED_TZ);
  const toTs = zonedDateTimeToUTC(to, "00:00", WRAPPED_TZ);
  const [letters, memories] = await Promise.all([
    supabase.from("direct_letters").select("id, title, body, created_at")
      .eq("space_id", spaceId).eq("status", "opened")
      .gte("created_at", fromTs).lt("created_at", toTs)
      .order("created_at", { ascending: true }).limit(200),
    supabase.from("our_memories").select("id, title, description, memory_date, created_at")
      .eq("space_id", spaceId).limit(1000),
  ]);
  const out: QuoteSource[] = [];
  for (const l of letters.data ?? []) {
    out.push({ id: `letter:${l.id}`, title: l.title || "surat", date: localDateISO(WRAPPED_TZ, new Date(l.created_at)), sentences: sentencesOf(l.body) });
  }
  for (const m of memories.data ?? []) {
    const date = m.memory_date ?? localDateISO(WRAPPED_TZ, new Date(m.created_at));
    if (date < from || date >= to) continue;
    out.push({ id: `memory:${m.id}`, title: m.title, date, sentences: sentencesOf(m.description) });
  }
  return out.filter((s) => s.sentences.length > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
}

export async function getWrapped(opts: {
  spaceId: string;
  me: { id: string; name: string; timezone: string };
  partner: { id: string; name: string } | null;
  year: number;
}): Promise<WrappedData | null> {
  const open = openable(opts.year);
  if (!open) return null;
  const { spaceId, me, partner, year } = opts;
  const edition = await ensureEdition(spaceId, year);
  const members = await spaceMembers(spaceId);
  const snapshot = edition.snapshot ?? (await computeSnapshot(spaceId, members, open.from, open.to));

  const v: Viewer = { spaceId, userId: me.id, partnerId: partner?.id ?? null, timezone: me.timezone };
  const supabase = await createClient();
  const fromTs = zonedDateTimeToUTC(open.from, "00:00", WRAPPED_TZ);
  const toTs = zonedDateTimeToUTC(open.to, "00:00", WRAPPED_TZ);

  const [road, sources, highlights, responses, reactions, view, featured, letterSongs, knowings] = await Promise.all([
    getYearRoad(v, open.from, open.to),
    quoteSources(spaceId, open.from, open.to),
    supabase.from("annual_wrapped_highlights")
      .select("id, highlight_type, selected_by, source_id, title, happened_on, quote_text")
      .eq("wrapped_id", edition.id).order("created_at", { ascending: true }),
    supabase.from("annual_wrapped_responses").select("user_id, question_key, answer, visibility").eq("wrapped_id", edition.id),
    supabase.from("annual_wrapped_reactions").select("user_id, page_key, reaction_type").eq("wrapped_id", edition.id),
    supabase.from("annual_wrapped_views").select("last_page, completed_at")
      .eq("wrapped_id", edition.id).eq("user_id", me.id).maybeSingle(),
    supabase.from("our_memories").select("id").eq("space_id", spaceId).eq("is_featured", true).limit(1).maybeSingle(),
    // Songs only from letters both have read.
    supabase.from("direct_letters").select("song_title")
      .eq("space_id", spaceId).eq("status", "opened").not("song_title", "is", null)
      .gte("created_at", fromTs).lt("created_at", toTs).limit(500),
    supabase.from("journey_knowings").select("author_id, emoji, label")
      .eq("space_id", spaceId).gte("created_at", fromTs).lt("created_at", toTs).limit(200),
  ]);

  const byId = new Map(road.map((f) => [f.id, f]));
  const sourceIds = new Set(sources.map((s) => s.id));
  const hl: Highlight[] = (highlights.data ?? [])
    .map((h) => ({
      id: h.id,
      type: h.highlight_type,
      by: h.selected_by,
      sourceId: h.source_id,
      title: h.title,
      date: h.happened_on,
      quote: h.quote_text,
      footprint: h.source_id ? (byId.get(h.source_id) ?? null) : null,
    }))
    // Something deleted since it was picked quietly leaves the story.
    .filter((h) => (h.type === "quote" ? !!h.sourceId && sourceIds.has(h.sourceId) : !h.sourceId || !!h.footprint));

  const mine: WrappedData["responses"]["mine"] = {};
  const theirs: WrappedData["responses"]["partner"] = {};
  for (const r of responses.data ?? []) {
    if (r.user_id === me.id) mine[r.question_key] = { answer: r.answer, shared: r.visibility === "shared" };
    else if (r.visibility === "shared") theirs[r.question_key] = r.answer;
  }
  const rMine: Record<string, WrappedReaction> = {};
  const rTheirs: Record<string, WrappedReaction> = {};
  for (const r of reactions.data ?? []) (r.user_id === me.id ? rMine : rTheirs)[r.page_key] = r.reaction_type;

  const songLabels = [
    ...(letterSongs.data ?? []).map((l) => l.song_title),
    ...road.filter((f) => f.kind === "song").map((f) => f.label),
  ];

  return {
    year,
    phase: open.phase,
    editable: open.phase === "live",
    window: { from: open.from, to: open.to },
    me: { id: me.id, name: me.name },
    partner,
    snapshot,
    road,
    featuredMemoryId: featured.data ? `memory:${featured.data.id}` : null,
    highlights: hl,
    quoteSources: sources,
    details: {
      songs: topCounts(songLabels, 5),
      watched: road.filter((f) => f.kind === "watch" && f.label).map((f) => f.label!).slice(0, 8),
      knowings: (knowings.data ?? []).slice(0, 6).map((k) => ({ emoji: k.emoji, label: k.label, mine: k.author_id === me.id })),
    },
    responses: { mine, partner: theirs },
    reactions: { mine: rMine, partner: rTheirs },
    view: { lastPage: view.data?.last_page ?? 0, completed: !!view.data?.completed_at },
  };
}

/** Home + archive: how far I've read each edition (my own rows only). */
export async function getReadState(spaceId: string, userId: string) {
  const supabase = await createClient();
  const { data: eds } = await supabase.from("annual_wrapped").select("id, year, status").eq("space_id", spaceId);
  const ids = (eds ?? []).map((e) => e.id);
  const { data: views } = ids.length
    ? await supabase.from("annual_wrapped_views").select("wrapped_id, last_page, completed_at").eq("user_id", userId).in("wrapped_id", ids)
    : { data: [] as { wrapped_id: string; last_page: number; completed_at: string | null }[] };
  const out = new Map<number, { status: string; lastPage: number; completed: boolean }>();
  for (const e of eds ?? []) {
    const v = (views ?? []).find((x) => x.wrapped_id === e.id);
    out.set(e.year, { status: e.status, lastPage: v?.last_page ?? 0, completed: !!v?.completed_at });
  }
  return out;
}
