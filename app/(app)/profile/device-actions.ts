"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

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
