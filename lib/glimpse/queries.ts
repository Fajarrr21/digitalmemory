import "server-only";
import { createClient } from "@/lib/supabase/server";
import { signPaths } from "@/lib/media";
import type { Database } from "@/lib/supabase/database.types";

export type GlimpseRow = Database["public"]["Tables"]["glimpses"]["Row"];
export type Glimpse = GlimpseRow & { url: string | null };

const COLS = "id, space_id, sender_id, recipient_id, photo_path, caption, created_at, seen_at";

async function withUrls(rows: GlimpseRow[]): Promise<Glimpse[]> {
  const signed = await signPaths(rows.map((r) => r.photo_path));
  return rows.map((r) => ({ ...r, url: signed[r.photo_path] ?? null }));
}

/** The whole back-and-forth (RLS: only our two). null = migration 0033 not run. */
export async function getGlimpses(spaceId: string, limit = 200): Promise<Glimpse[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("glimpses")
    .select(COLS)
    .eq("space_id", spaceId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return null;
  return withUrls(data ?? []);
}

/** The newest photo sent to me that I haven't seen — the one that pops up. */
export async function getNewestUnseenGlimpse(userId: string): Promise<Glimpse | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("glimpses")
      .select(COLS)
      .eq("recipient_id", userId)
      .is("seen_at", null)
      .order("created_at", { ascending: false })
      .limit(1);
    if (error || !data?.length) return null;
    return (await withUrls(data))[0];
  } catch {
    return null;
  }
}

/** How many photos wait for me (null = not set up). */
export async function countUnseenGlimpses(userId: string): Promise<number | null> {
  try {
    const supabase = await createClient();
    const { count, error } = await supabase
      .from("glimpses")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", userId)
      .is("seen_at", null);
    if (error) return null;
    return count ?? 0;
  } catch {
    return null;
  }
}
