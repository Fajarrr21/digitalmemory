"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getPartner, getSpaceContext } from "@/lib/auth";
import { getYearRoad } from "@/lib/journey/queries";
import { ensureEdition, openable, quoteSources } from "@/lib/wrapped/queries";
import { PAGES, isQuoteOf } from "@/lib/wrapped/logic";
import { RESPONSE_KEYS } from "./wrapped-config";

export type WrappedResult = { ok?: boolean; error?: string };

const Year = z.number().int().min(2020).max(2200);

/** Who's asking + the edition, after checking the year can be opened at all. */
async function edition(year: number, needEditable: boolean) {
  const y = Year.safeParse(year);
  if (!y.success) return { error: "Tahunnya nggak dikenal." } as const;
  const ctx = await getSpaceContext();
  if (!ctx) return { error: "Kamu belum masuk." } as const;
  const open = openable(y.data);
  if (!open) return { error: "Edisi ini belum dibuka." } as const;
  if (needEditable && open.phase !== "live") return { error: "Tahun ini sudah selesai, isinya disimpan apa adanya." } as const;
  const ed = await ensureEdition(ctx.spaceId, y.data);
  return { ctx, open, id: ed.id } as const;
}

const failed = (msg = "Gagal menyimpan. Sudah jalankan migration 0035?") => ({ error: msg });

export async function saveProgress(year: number, page: number, completed: boolean): Promise<WrappedResult> {
  const e = await edition(year, false);
  if ("error" in e) return { error: e.error };
  const p = z.number().int().min(0).max(PAGES.length - 1).safeParse(page);
  if (!p.success) return { error: "Halaman nggak dikenal." };
  const supabase = await createClient();
  const now = new Date().toISOString();
  const { data: cur } = await supabase
    .from("annual_wrapped_views")
    .select("completed_at")
    .eq("wrapped_id", e.id)
    .eq("user_id", e.ctx.userId)
    .maybeSingle();
  const { error } = await supabase.from("annual_wrapped_views").upsert(
    {
      wrapped_id: e.id,
      user_id: e.ctx.userId,
      last_page: p.data,
      completed_at: cur?.completed_at ?? (completed ? now : null),
      last_opened_at: now,
    },
    { onConflict: "wrapped_id,user_id" },
  );
  return error ? failed() : { ok: true };
}

const ReactSchema = z.object({
  page: z.enum(PAGES),
  type: z.enum(["remember", "special", "favorite", "again"]).nullable(),
});

export async function react(year: number, page: string, type: string | null): Promise<WrappedResult> {
  const e = await edition(year, false);
  if ("error" in e) return { error: e.error };
  const v = ReactSchema.safeParse({ page, type });
  if (!v.success) return { error: "Reaksinya nggak dikenal." };
  const supabase = await createClient();
  const { error } = v.data.type
    ? await supabase
        .from("annual_wrapped_reactions")
        .upsert(
          { wrapped_id: e.id, user_id: e.ctx.userId, page_key: v.data.page, reaction_type: v.data.type },
          { onConflict: "wrapped_id,user_id,page_key" },
        )
    : await supabase
        .from("annual_wrapped_reactions")
        .delete()
        .eq("wrapped_id", e.id)
        .eq("user_id", e.ctx.userId)
        .eq("page_key", v.data.page);
  if (error) return failed();
  revalidatePath(`/wrapped/${year}`);
  return { ok: true };
}

const HighlightSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("footprint"),
    type: z.enum(["memorable", "milestone", "chapter"]),
    sourceId: z.string().max(60),
  }),
  z.object({
    kind: z.literal("custom"),
    title: z.string().trim().min(1, "Kasih nama momennya dulu.").max(80, "Maksimal 80 huruf."),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggalnya belum benar."),
  }),
  z.object({
    kind: z.literal("quote"),
    sourceId: z.string().max(60),
    quote: z.string().trim().min(3).max(300),
  }),
]);

export async function addHighlight(year: number, input: unknown): Promise<WrappedResult> {
  const e = await edition(year, true);
  if ("error" in e) return { error: e.error };
  const v = HighlightSchema.safeParse(input);
  if (!v.success) return { error: v.error.issues[0].message };
  const { ctx, open } = e;
  const supabase = await createClient();
  const base = { wrapped_id: e.id, selected_by: ctx.userId };
  const d = v.data;

  let row;
  if (d.kind === "footprint") {
    // Only something on this year's road, as YOU can see it.
    const partner = await getPartner(ctx.spaceId, ctx.userId);
    const road = await getYearRoad(
      { spaceId: ctx.spaceId, userId: ctx.userId, partnerId: partner?.id ?? null, timezone: ctx.profile.timezone },
      open.from,
      open.to,
    );
    const f = road.find((x) => x.id === d.sourceId);
    if (!f) return { error: "Momen itu nggak ada di tahun ini." };
    if (d.type === "chapter") {
      await supabase
        .from("annual_wrapped_highlights")
        .delete()
        .eq("wrapped_id", e.id)
        .eq("selected_by", ctx.userId)
        .eq("highlight_type", "chapter");
    }
    row = { ...base, source_type: "footprint" as const, source_id: f.id, highlight_type: d.type, happened_on: f.date };
  } else if (d.kind === "custom") {
    if (d.date < open.from || d.date >= open.to) return { error: "Tanggalnya di luar tahun ini." };
    row = { ...base, source_type: "custom" as const, highlight_type: "milestone" as const, title: d.title, happened_on: d.date };
  } else {
    const src = (await quoteSources(ctx.spaceId, open.from, open.to)).find((s) => s.id === d.sourceId);
    if (!src || !src.sentences.some((s) => isQuoteOf(d.quote, s))) {
      return { error: "Kutipan harus diambil dari surat atau kenangan yang sudah sama-sama dibaca." };
    }
    row = { ...base, source_type: "footprint" as const, source_id: src.id, highlight_type: "quote" as const, quote_text: d.quote, happened_on: src.date };
  }

  const { error } = await supabase.from("annual_wrapped_highlights").insert(row);
  if (error) return error.code === "23505" ? { ok: true } : failed();
  revalidatePath(`/wrapped/${year}`);
  return { ok: true };
}

export async function removeHighlight(year: number, id: string): Promise<WrappedResult> {
  const e = await edition(year, true);
  if ("error" in e) return { error: e.error };
  if (!z.string().uuid().safeParse(id).success) return { error: "Nggak ketemu." };
  const supabase = await createClient();
  // RLS: only your own pick, only while the year is running.
  const { error } = await supabase
    .from("annual_wrapped_highlights")
    .delete()
    .eq("id", id)
    .eq("wrapped_id", e.id)
    .eq("selected_by", e.ctx.userId);
  if (error) return failed();
  revalidatePath(`/wrapped/${year}`);
  return { ok: true };
}

const ResponseSchema = z.object({
  key: z.string().refine((k) => RESPONSE_KEYS.includes(k)),
  answer: z.string().trim().max(1500, "Maksimal 1500 huruf."),
  shared: z.boolean(),
});

export async function saveResponse(
  year: number,
  input: { key: string; answer: string; shared: boolean },
): Promise<WrappedResult> {
  const e = await edition(year, true);
  if ("error" in e) return { error: e.error };
  const v = ResponseSchema.safeParse(input);
  if (!v.success) return { error: v.error.issues[0].message };
  const supabase = await createClient();
  const { error } = v.data.answer
    ? await supabase.from("annual_wrapped_responses").upsert(
        {
          wrapped_id: e.id,
          user_id: e.ctx.userId,
          question_key: v.data.key,
          answer: v.data.answer,
          visibility: v.data.shared ? "shared" : "private",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "wrapped_id,user_id,question_key" },
      )
    : await supabase
        .from("annual_wrapped_responses")
        .delete()
        .eq("wrapped_id", e.id)
        .eq("user_id", e.ctx.userId)
        .eq("question_key", v.data.key);
  if (error) return failed();
  revalidatePath(`/wrapped/${year}`);
  return { ok: true };
}

const PARTS = ["numbers", "moment", "months", "together"] as const;

export async function logExport(year: number, parts: string[]): Promise<WrappedResult> {
  const e = await edition(year, false);
  if ("error" in e) return { error: e.error };
  const v = z.array(z.enum(PARTS)).min(1).max(PARTS.length).safeParse(parts);
  if (!v.success) return { error: "Pilihannya nggak dikenal." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("annual_wrapped_exports")
    .insert({ wrapped_id: e.id, user_id: e.ctx.userId, export_type: [...new Set(v.data)].sort().join(",") });
  return error ? failed() : { ok: true };
}
