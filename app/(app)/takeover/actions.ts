"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSpaceContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { localDateISO } from "@/lib/date";
import { TakeoverSchema, canEdit, type TakeoverInput } from "@/lib/takeover/logic";
import { getKeeper } from "@/lib/takeover/queries";

type Result = { ok?: boolean; error?: string; id?: string };

/** Create (no id) or edit a takeover. Author only; edits only while the day is still ahead. */
export async function saveTakeover(input: TakeoverInput, id?: string): Promise<Result> {
  const ctx = await getSpaceContext();
  if (!ctx) return { error: "Sesi kamu habis. Masuk lagi ya." };
  if (ctx.role !== "author") return { error: "Cuma author yang bisa menyiapkan ini." };

  const parsed = TakeoverSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Coba cek lagi isinya." };
  const data = parsed.data;

  const keeper = await getKeeper(ctx.spaceId);
  const keeperToday = localDateISO(keeper?.timezone);
  if (data.day < keeperToday) return { error: "Tanggalnya sudah lewat." };

  const supabase = await createClient();
  const row = {
    day: data.day,
    app_name: data.app_name,
    accent: data.accent,
    greeting: data.greeting,
    notes: data.notes,
    closing: data.closing ? data.closing : null,
  };

  if (id) {
    if (!z.string().uuid().safeParse(id).success) return { error: "Takeover-nya nggak dikenal." };
    const { data: cur } = await supabase.from("takeover_days").select("day").eq("id", id).maybeSingle();
    if (!cur) return { error: "Takeover-nya nggak ketemu." };
    if (!canEdit(cur.day, keeperToday)) return { error: "Harinya sudah mulai — yang ini sudah nggak bisa diubah." };
  }

  const { data: saved, error } = id
    ? await supabase.from("takeover_days").update(row).eq("id", id).eq("space_id", ctx.spaceId).select("id").maybeSingle()
    : await supabase
        .from("takeover_days")
        .insert({ ...row, space_id: ctx.spaceId, created_by: ctx.userId })
        .select("id")
        .single();

  if (error?.code === "23505") return { error: "Tanggal itu sudah punya takeover." };
  if (error || !saved) return { error: "Gagal menyimpan. Coba lagi ya." };

  revalidatePath("/takeover");
  revalidatePath("/", "layout");
  return { ok: true, id: saved.id };
}

export async function deleteTakeover(id: string): Promise<Result> {
  const ctx = await getSpaceContext();
  if (!ctx || ctx.role !== "author") return { error: "Nggak bisa." };
  if (!z.string().uuid().safeParse(id).success) return { error: "Takeover-nya nggak dikenal." };

  const keeper = await getKeeper(ctx.spaceId);
  const supabase = await createClient();
  const { data: cur } = await supabase.from("takeover_days").select("day").eq("id", id).maybeSingle();
  if (!cur) return { error: "Takeover-nya nggak ketemu." };
  if (!canEdit(cur.day, localDateISO(keeper?.timezone))) return { error: "Harinya sudah mulai — biarkan jadi kenangan." };

  const { error } = await supabase.from("takeover_days").delete().eq("id", id);
  if (error) return { error: "Gagal menghapus." };
  revalidatePath("/takeover");
  return { ok: true };
}
