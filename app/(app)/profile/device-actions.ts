"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSpaceContext } from "@/lib/auth";

/** Widget devices — owner-only by RLS (0034); only private_mode is writable. */

export async function setDevicePrivate(id: string, on: boolean): Promise<void> {
  if (typeof id !== "string" || typeof on !== "boolean") return;
  const supabase = await createClient();
  await supabase.from("devices").update({ private_mode: on }).eq("id", id);
  revalidatePath("/profile");
}

export async function releaseDevice(id: string): Promise<void> {
  if (typeof id !== "string") return;
  const supabase = await createClient();
  await supabase.from("devices").delete().eq("id", id);
  revalidatePath("/profile");
}

/** profiles.notif_prefs.glimpse_push — Sekilas push on/off for me. */
export async function setGlimpsePush(enabled: boolean): Promise<void> {
  const ctx = await getSpaceContext();
  if (!ctx || typeof enabled !== "boolean") return;
  const supabase = await createClient();
  const prefs = { ...(ctx.profile.notif_prefs ?? {}), glimpse_push: enabled };
  await supabase.from("profiles").update({ notif_prefs: prefs }).eq("id", ctx.userId);
  revalidatePath("/profile");
}
