"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getPartner, getSpaceContext } from "@/lib/auth";
import { cleanCaption, isOwnGlimpsePath } from "@/lib/glimpse/logic";
import { notifyGlimpse } from "@/lib/notify/glimpse";

/**
 * Sekilas — server actions. The photo is uploaded from the browser first; this
 * only saves the row pointing at it. RLS + checks in migration 0033 are the
 * real gate (send as yourself, to your partner, from your own folder).
 * Deliberately no WhatsApp, no AI — only an FCM nudge to their phone.
 */

export type GlimpseResult = { ok?: boolean; error?: string };

function refresh() {
  revalidatePath("/glimpse");
  revalidatePath("/");
}

export async function sendGlimpse(path: string, rawCaption: string): Promise<GlimpseResult> {
  const ctx = await getSpaceContext();
  if (!ctx) return { error: "Sesi kamu habis. Masuk lagi ya." };
  if (typeof path !== "string" || !isOwnGlimpsePath(path, ctx.spaceId, ctx.userId)) {
    return { error: "Fotonya nggak dikenal." };
  }
  const c = cleanCaption(rawCaption);
  if ("error" in c) return { error: c.error };
  const partner = await getPartner(ctx.spaceId, ctx.userId);
  if (!partner) return { error: "Belum ada pasangan di space ini." };

  const supabase = await createClient();
  const { error } = await supabase.from("glimpses").insert({
    space_id: ctx.spaceId,
    sender_id: ctx.userId,
    recipient_id: partner.id,
    photo_path: path,
    caption: c.caption,
  });
  if (error) return { error: "Gagal mengirim. Sudah jalankan migration 0033?" };
  after(() => notifyGlimpse(partner.id));
  refresh();
  return { ok: true };
}

/** Takes back a fresh upload whose row never got saved. Own glimpse folder only. */
export async function discardGlimpseUpload(path: string): Promise<void> {
  const ctx = await getSpaceContext();
  if (!ctx || typeof path !== "string" || !isOwnGlimpsePath(path, ctx.spaceId, ctx.userId)) return;
  const supabase = await createClient();
  await supabase.storage.from("media").remove([path]);
}

/** I saw it (and anything older still waiting). Recipient only — enforced in glimpse_seen. */
export async function markGlimpseSeen(id: string): Promise<void> {
  if (typeof id !== "string") return;
  const supabase = await createClient();
  await supabase.rpc("glimpse_seen", { p_glimpse: id });
  refresh();
}

/** The sender takes one back — gone for both, file included. */
export async function deleteGlimpse(id: string): Promise<GlimpseResult> {
  const ctx = await getSpaceContext();
  if (!ctx || typeof id !== "string") return { error: "Sesi kamu habis." };
  const supabase = await createClient();
  const { data } = await supabase
    .from("glimpses")
    .delete()
    .eq("id", id)
    .eq("sender_id", ctx.userId)
    .select("photo_path");
  const paths = (data ?? []).map((r) => r.photo_path);
  if (paths.length) await supabase.storage.from("media").remove(paths);
  refresh();
  return { ok: true };
}
