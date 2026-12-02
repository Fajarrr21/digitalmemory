import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { localDateISO, localHour } from "@/lib/date";
import type { SpaceContext } from "@/lib/auth";
import type { AccentKey, NotePage } from "./logic";

export type Takeover = {
  id: string;
  day: string;
  app_name: string;
  accent: AccentKey;
  greeting: string;
  notes: Partial<Record<NotePage, string>>;
  closing: string | null;
};

const COLUMNS = "id, day, app_name, accent, greeting, notes, closing";

/** The keeper of this space: her id, name and timezone — "today" is always HER today. */
export const getKeeper = cache(async (spaceId: string) => {
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("space_members")
    .select("user_id")
    .eq("space_id", spaceId)
    .eq("role", "keeper")
    .maybeSingle();
  if (!m) return null;
  const { data: p } = await supabase
    .from("profiles")
    .select("nickname, display_name, timezone, avatar_path")
    .eq("id", m.user_id)
    .maybeSingle();
  return {
    id: m.user_id as string,
    name: (p?.nickname || p?.display_name || "Dia") as string,
    timezone: (p?.timezone ?? null) as string | null,
    avatarPath: (p?.avatar_path ?? null) as string | null,
  };
});

/** Today's takeover (keeper's date), or null. RLS hides future ones from her;
 *  a missing table (0032 not run) just means no takeover. Deduped per request. */
export const getTodayTakeover = cache(async (ctx: SpaceContext) => {
  const keeper = await getKeeper(ctx.spaceId);
  if (!keeper) return null;
  const today = localDateISO(keeper.timezone);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("takeover_days")
    .select(COLUMNS)
    .eq("space_id", ctx.spaceId)
    .eq("day", today)
    .maybeSingle();
  if (error || !data) return null;
  return {
    takeover: data as Takeover,
    hour: localHour(keeper.timezone),
    keeper,
    isKeeper: ctx.role === "keeper",
  };
});

/** Every takeover the viewer may read (author: all; keeper: today and before). */
export async function listTakeovers(spaceId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("takeover_days")
    .select(COLUMNS)
    .eq("space_id", spaceId)
    .order("day", { ascending: false });
  return { ready: !error, list: (data ?? []) as Takeover[] };
}

export async function getTakeover(spaceId: string, id: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("takeover_days")
    .select(COLUMNS)
    .eq("space_id", spaceId)
    .eq("id", id)
    .maybeSingle();
  return (data as Takeover | null) ?? null;
}
