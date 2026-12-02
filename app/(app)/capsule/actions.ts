"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSpaceContext } from "@/lib/auth";
import { localDateISO } from "@/lib/date";

export type CapsuleState = { ok?: boolean; error?: string };

const CapsuleSchema = z.object({
  title: z.string().trim().min(1, "Kasih nama kapsulnya dulu ya.").max(80),
  open_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggalnya belum benar."),
});

export async function createCapsule(_prev: CapsuleState, fd: FormData): Promise<CapsuleState> {
  const ctx = await getSpaceContext();
  if (!ctx) return { error: "Kamu belum masuk." };
  const v = CapsuleSchema.safeParse({ title: fd.get("title"), open_on: fd.get("open_on") });
  if (!v.success) return { error: v.error.issues[0].message };
  if (v.data.open_on <= localDateISO(ctx.profile.timezone)) {
    return { error: "Pilih tanggal di masa depan ya — kapsul itu buat nanti." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("time_capsules")
    .insert({ space_id: ctx.spaceId, created_by: ctx.userId, ...v.data })
    .select("id")
    .single();
  if (error || !data) return { error: "Kapsulnya gagal dibuat. Sudah jalankan migration 0031?" };
  revalidatePath("/capsule");
  redirect(`/capsule/${data.id}`);
}

const ItemSchema = z
  .object({
    capsule_id: z.string().uuid(),
    kind: z.enum(["note", "wish"]),
    body: z.string().trim().max(3000),
    photo: z.string(),
    audio: z.string(),
    audio_seconds: z.coerce.number().int().min(1).max(300).optional(),
  })
  .refine((v) => v.body || v.photo || v.audio, { message: "Isinya masih kosong." });

/** Files are uploaded from the browser first; this only saves the row pointing at them. */
export async function addCapsuleItem(fd: FormData): Promise<CapsuleState> {
  const ctx = await getSpaceContext();
  if (!ctx) return { error: "Kamu belum masuk." };
  const v = ItemSchema.safeParse({
    capsule_id: fd.get("capsule_id"),
    kind: fd.get("kind"),
    body: fd.get("body") ?? "",
    photo: fd.get("photo") ?? "",
    audio: fd.get("audio") ?? "",
    audio_seconds: fd.get("audio_seconds") || undefined,
  });
  if (!v.success) return { error: v.error.issues[0].message };
  const own = `${ctx.spaceId}/${ctx.userId}/capsule/`;
  for (const p of [v.data.photo, v.data.audio]) {
    if (p && (!p.startsWith(own) || p.includes(".."))) return { error: "File-nya nggak dikenal." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("capsule_items").insert({
    capsule_id: v.data.capsule_id,
    space_id: ctx.spaceId,
    author_id: ctx.userId,
    kind: v.data.kind,
    body: v.data.body || null,
    photo_path: v.data.photo || null,
    audio_path: v.data.audio || null,
    audio_seconds: v.data.audio ? (v.data.audio_seconds ?? null) : null,
  });
  if (error) return { error: "Gagal menyimpan. Mungkin kapsulnya sudah dibuka?" };
  revalidatePath(`/capsule/${v.data.capsule_id}`);
  return { ok: true };
}

export async function deleteCapsuleItem(id: string, capsuleId: string): Promise<void> {
  const ctx = await getSpaceContext();
  if (!ctx) return;
  const supabase = await createClient();
  const { data } = await supabase
    .from("capsule_items")
    .delete()
    .eq("id", id)
    .eq("author_id", ctx.userId)
    .select("photo_path, audio_path");
  const paths = (data ?? []).flatMap((r) => [r.photo_path, r.audio_path]).filter((p): p is string => !!p);
  if (paths.length) await supabase.storage.from("media").remove(paths);
  revalidatePath(`/capsule/${capsuleId}`);
}

/** Takes back a fresh upload whose row never got saved. Own capsule folder only. */
export async function discardCapsuleUpload(path: string): Promise<void> {
  const ctx = await getSpaceContext();
  if (!ctx) return;
  if (!path.startsWith(`${ctx.spaceId}/${ctx.userId}/capsule/`) || path.includes("..")) return;
  const supabase = await createClient();
  await supabase.storage.from("media").remove([path]);
}

export async function openCapsule(id: string): Promise<CapsuleState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("capsule_open", { p_id: id });
  if (error) {
    return {
      error: error.message.includes("capsule_not_yet") ? "Belum waktunya. Sabar sedikit lagi ♡" : "Gagal membuka.",
    };
  }
  revalidatePath("/capsule");
  revalidatePath(`/capsule/${id}`);
  return { ok: true };
}
