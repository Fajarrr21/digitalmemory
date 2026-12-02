import Link from "next/link";
import { notFound } from "next/navigation";
import { getPartner, getSpaceContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getOurMemories } from "@/lib/our-memories";
import { formatDateLabel } from "@/lib/date";
import { neighbors } from "@/lib/us/logic";
import { MemorySides } from "../memory-sides";
import { MemoryPhotos } from "./memory-photos";
import { MemoryDetailActions } from "./memory-detail-actions";

export default async function MemoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const ctx = await getSpaceContext();
  if (!ctx) return null;

  const supabase = await createClient();
  const [memories, partner, sides, authors] = await Promise.all([
    getOurMemories(ctx.spaceId),
    getPartner(ctx.spaceId, ctx.userId),
    // RLS: mine always; theirs only where I've written mine.
    supabase.from("memory_sides").select("author_id, body").eq("memory_id", id),
    supabase.rpc("memory_side_authors", { p_space: ctx.spaceId }),
  ]);
  const m = memories.find((x) => x.id === id);
  if (!m) notFound();

  const { prev, next } = neighbors(memories, id);
  const sidesReady = !sides.error; // false until migration 0031 is run
  const mine = sides.data?.find((s) => s.author_id === ctx.userId)?.body ?? null;
  const theirs = sides.data?.find((s) => s.author_id !== ctx.userId)?.body ?? null;
  const theyWrote = (authors.data ?? []).some((a) => a.memory_id === id && a.author_id !== ctx.userId);

  return (
    <article className="flex flex-col gap-8">
      <nav className="flex items-center justify-between gap-3">
        <Link href="/us" className="-ml-2 inline-flex min-h-11 items-center px-2 text-sm text-ink-soft hover:text-accent-ink">
          ← Our Little Universe
        </Link>
        <MemoryDetailActions
          memory={{
            id: m.id,
            title: m.title,
            description: m.description,
            memory_date: m.memory_date,
            is_featured: m.is_featured,
            media: m.media,
          }}
          spaceId={ctx.spaceId}
          userId={ctx.userId}
        />
      </nav>

      <header className="flex flex-col gap-2">
        {m.memory_date ? (
          <p className="font-mono text-sm text-ink-faint">{formatDateLabel(m.memory_date)}</p>
        ) : (
          <p className="font-hand text-lg text-accent-ink">someday / undated</p>
        )}
        <h1 className="font-display text-3xl font-medium text-ink text-balance sm:text-4xl">
          {m.is_featured ? <span className="mr-2 text-accent-ink" title="Kenangan pilihan">★</span> : null}
          {m.title}
        </h1>
      </header>

      {m.media.length > 0 ? <MemoryPhotos media={m.media} title={m.title} /> : null}

      {m.description ? (
        <p className="max-w-[65ch] whitespace-pre-line text-[17px] leading-relaxed text-ink">{m.description}</p>
      ) : null}

      {sidesReady && partner ? (
        <section aria-label="Dua Sisi" className="flex flex-col gap-2 border-t border-rule-soft pt-6">
          <MemorySides
            memoryId={m.id}
            mine={mine}
            theirs={theirs}
            theyWrote={theyWrote}
            partnerName={partner.name}
          />
        </section>
      ) : null}

      <nav aria-label="Kenangan lain" className="grid grid-cols-2 gap-3 border-t border-rule-soft pt-6">
        {prev ? (
          <Link href={`/us/${prev.id}`} className="flex min-h-11 flex-col rounded-2xl border border-rule bg-paper p-4 transition hover:border-accent-ink/40">
            <span className="text-xs text-ink-faint">← sebelumnya</span>
            <span className="truncate font-display text-ink">{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/us/${next.id}`} className="flex min-h-11 flex-col items-end rounded-2xl border border-rule bg-paper p-4 text-right transition hover:border-accent-ink/40">
            <span className="text-xs text-ink-faint">berikutnya →</span>
            <span className="w-full truncate font-display text-ink">{next.title}</span>
          </Link>
        ) : null}
      </nav>
    </article>
  );
}
