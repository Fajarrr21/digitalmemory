"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSpaceContext } from "@/lib/auth";
import { IMAGE_MIME, VIDEO_MIME, MAX_FILES_PER_ACTIVITY } from "@/lib/media-config";

const MediaMetaSchema = z.object({
  storage_path: z.string().min(1),
  type: z.enum(["image", "video"]),
  mime: z.string().refine((m) => [...IMAGE_MIME, ...VIDEO_MIME].includes(m), "mime tidak valid"),
  size_bytes: z.number().int().nonnegative(),
  width: z.number().int().positive().nullable().optional(),
  height: z.number().int().positive().nullable().optional(),
  duration: z.number().nonnegative().nullable().optional(),
});

const CreateMemorySchema = z.object({
  title: z.string().trim().min(1, "Kasih judul dulu ya.").max(160),
  description: z.string().trim().max(4000).optional(),
  memory_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  is_featured: z.boolean().optional(),
  media: z.array(MediaMetaSchema).max(MAX_FILES_PER_ACTIVITY).default([]),
});

export type CreateMemoryInput = z.input<typeof CreateMemorySchema>;
export type MemoryResult = { ok?: boolean; error?: string; id?: string };

export async function createMemory(input: CreateMemoryInput): Promise<MemoryResult> {
  const ctx = await getSpaceContext();
  if (!ctx) return { error: "Sesi kamu habis. Masuk lagi ya." };

  const parsed = CreateMemorySchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Coba cek lagi isinya." };
  const data = parsed.data;

  const prefix = `${ctx.spaceId}/${ctx.userId}/`;
  if (data.media.some((m) => !m.storage_path.startsWith(prefix))) {
    return { error: "Ada berkas yang tidak sah." };
  }

  const supabase = await createClient();
  const { data: memory, error } = await supabase
    .from("our_memories")
    .insert({
      space_id: ctx.spaceId,
      created_by: ctx.userId,
      title: data.title,
      description: data.description || null,
      memory_date: data.memory_date ? data.memory_date : null,
      is_featured: data.is_featured ?? false,
    })
    .select("id")
    .single();

  if (error || !memory) return { error: "Gagal menyimpan kenangan. Coba lagi ya. ♡" };

  if (data.media.length > 0) {
    const { error: mErr } = await supabase.from("media").insert(
      data.media.map((m) => ({
        space_id: ctx.spaceId,
        owner_id: ctx.userId,
        memory_id: memory.id,
        type: m.type,
        storage_path: m.storage_path,
        mime: m.mime,
        size_bytes: m.size_bytes,
        width: m.width ?? null,
        height: m.height ?? null,
        duration: m.duration ?? null,
      })),
    );
    if (mErr) return { error: "Kenangannya tersimpan, tapi ada media yang gagal." };
  }

  revalidatePath("/us");
  return { ok: true, id: memory.id };
}

export async function deleteMemory(memoryId: string): Promise<{ ok: boolean }> {
  const ctx = await getSpaceContext();
  if (!ctx) return { ok: false };

  // Both members may delete any shared memory. Admin client so a member can
  // also remove the partner's files from storage.
  const admin = createAdminClient();
  const { data: memory } = await admin
    .from("our_memories")
    .select("id, space_id")
    .eq("id", memoryId)
    .maybeSingle();
  if (!memory || memory.space_id !== ctx.spaceId) return { ok: false };

  const { data: media } = await admin
    .from("media")
    .select("storage_path")
    .eq("memory_id", memoryId);
  const paths = (media ?? []).map((m) => m.storage_path);
  if (paths.length > 0) await admin.storage.from("media").remove(paths);

  const { error } = await admin.from("our_memories").delete().eq("id", memoryId);
  if (error) return { ok: false };

  revalidatePath("/us");
  return { ok: true };
}

/** Dua Sisi: your own version of a memory ('' takes it back). RLS keeps it yours. */
export async function saveMemorySide(memoryId: string, body: string): Promise<MemoryResult> {
  const ctx = await getSpaceContext();
  if (!ctx) return { error: "Kamu belum masuk." };
  const text = body.trim();
  if (text.length > 3000) return { error: "Kepanjangan sedikit (maks 3000 huruf)." };
  if (!z.string().uuid().safeParse(memoryId).success) return { error: "Kenangannya nggak dikenal." };
  const supabase = await createClient();
  const { error } = text
    ? await supabase.from("memory_sides").upsert(
        {
          memory_id: memoryId,
          space_id: ctx.spaceId,
          author_id: ctx.userId,
          body: text,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "memory_id,author_id" },
      )
    : await supabase.from("memory_sides").delete().eq("memory_id", memoryId).eq("author_id", ctx.userId);
  if (error) return { error: "Gagal menyimpan versimu. Coba lagi ya." };
  revalidatePath("/us");
  return { ok: true };
}

const UpdateMemorySchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1, "Kasih judul dulu ya.").max(160),
  description: z.string().trim().max(4000).optional(),
  memory_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  media: z.array(MediaMetaSchema).max(MAX_FILES_PER_ACTIVITY).default([]),
});

export type UpdateMemoryInput = z.input<typeof UpdateMemorySchema>;

/** Edit words/date and attach new media. Both members may edit (RLS 0007). */
export async function updateMemory(input: UpdateMemoryInput): Promise<MemoryResult> {
  const ctx = await getSpaceContext();
  if (!ctx) return { error: "Sesi kamu habis. Masuk lagi ya." };

  const parsed = UpdateMemorySchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Coba cek lagi isinya." };
  const data = parsed.data;

  const prefix = `${ctx.spaceId}/${ctx.userId}/`;
  if (data.media.some((m) => !m.storage_path.startsWith(prefix))) {
    return { error: "Ada berkas yang tidak sah." };
  }

  const supabase = await createClient();
  const { count: existing } = await supabase
    .from("media")
    .select("id", { count: "exact", head: true })
    .eq("memory_id", data.id);
  if ((existing ?? 0) + data.media.length > MAX_FILES_PER_ACTIVITY) {
    return { error: `Maksimal ${MAX_FILES_PER_ACTIVITY} foto/video per kenangan.` };
  }

  const { data: memory, error } = await supabase
    .from("our_memories")
    .update({
      title: data.title,
      description: data.description || null,
      memory_date: data.memory_date ? data.memory_date : null,
    })
    .eq("id", data.id)
    .eq("space_id", ctx.spaceId)
    .select("id")
    .maybeSingle();
  if (error || !memory) return { error: "Gagal menyimpan perubahan. Coba lagi ya. ♡" };

  if (data.media.length > 0) {
    const { error: mErr } = await supabase.from("media").insert(
      data.media.map((m) => ({
        space_id: ctx.spaceId,
        owner_id: ctx.userId,
        memory_id: memory.id,
        type: m.type,
        storage_path: m.storage_path,
        mime: m.mime,
        size_bytes: m.size_bytes,
        width: m.width ?? null,
        height: m.height ?? null,
        duration: m.duration ?? null,
      })),
    );
    if (mErr) return { error: "Perubahan tersimpan, tapi ada media yang gagal." };
  }

  revalidatePath("/us");
  revalidatePath(`/us/${memory.id}`);
  return { ok: true, id: memory.id };
}

/** Remove one photo/video from a memory. Admin client, same as deleteMemory,
 *  so either of you can take out the partner's file too. */
export async function removeMemoryMedia(mediaId: string): Promise<{ ok: boolean }> {
  const ctx = await getSpaceContext();
  if (!ctx || !z.string().uuid().safeParse(mediaId).success) return { ok: false };

  const admin = createAdminClient();
  const { data: media } = await admin
    .from("media")
    .select("id, space_id, memory_id, storage_path")
    .eq("id", mediaId)
    .maybeSingle();
  if (!media || media.space_id !== ctx.spaceId || !media.memory_id) return { ok: false };

  const { error } = await admin.from("media").delete().eq("id", mediaId);
  if (error) return { ok: false };
  await admin.storage.from("media").remove([media.storage_path]);

  revalidatePath("/us");
  revalidatePath(`/us/${media.memory_id}`);
  return { ok: true };
}

/** The one featured memory per space: choosing one releases the old. `null` clears it. */
export async function setFeaturedMemory(memoryId: string | null): Promise<{ ok: boolean }> {
  const ctx = await getSpaceContext();
  if (!ctx) return { ok: false };
  if (memoryId !== null && !z.string().uuid().safeParse(memoryId).success) return { ok: false };

  const supabase = await createClient();
  const { error: clearErr } = await supabase
    .from("our_memories")
    .update({ is_featured: false })
    .eq("space_id", ctx.spaceId)
    .eq("is_featured", true);
  if (clearErr) return { ok: false };

  if (memoryId) {
    const { error } = await supabase
      .from("our_memories")
      .update({ is_featured: true })
      .eq("id", memoryId)
      .eq("space_id", ctx.spaceId);
    if (error) return { ok: false };
    revalidatePath(`/us/${memoryId}`);
  }
  revalidatePath("/us");
  return { ok: true };
}
