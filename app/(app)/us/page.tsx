import Link from "next/link";
import { getSpaceContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getOurMemories, type OurMemory } from "@/lib/our-memories";
import { getWatchMemories } from "@/lib/watch/queries";
import { formatDateLabel } from "@/lib/date";
import { groupByYearMonth, memoryStats, monthName } from "@/lib/us/logic";
import { Eyebrow } from "@/components/ui/eyebrow";
import { PaperCard } from "@/components/ui/paper-card";
import { Scribble } from "@/components/ui/scribble";
import { MemoryComposer } from "./memory-composer";
import { MemoryGallery } from "./memory-gallery";
import { MemoryThumb } from "./memory-thumb";

const chip =
  "inline-flex min-h-11 items-center rounded-full border border-rule bg-paper px-4 text-sm text-accent-ink transition hover:border-accent-ink/40";

export default async function UsPage() {
  const ctx = await getSpaceContext();
  if (!ctx) return null;

  const supabase = await createClient();
  const [memories, watched, mySides, authors] = await Promise.all([
    getOurMemories(ctx.spaceId),
    getWatchMemories(ctx.spaceId, 3),
    supabase.from("memory_sides").select("memory_id").eq("space_id", ctx.spaceId).eq("author_id", ctx.userId),
    supabase.rpc("memory_side_authors", { p_space: ctx.spaceId }),
  ]);
  // 👀 marker: a memory where either of you has written a side (0031; empty if not run).
  const withSides = new Set([
    ...(mySides.data ?? []).map((s) => s.memory_id),
    ...(authors.data ?? []).map((a) => a.memory_id),
  ]);

  const stats = memoryStats(memories);
  const featured = memories.find((m) => m.is_featured) ?? null;
  const { years, undated } = groupByYearMonth(memories);

  return (
    // Breaks out of the shared 2xl column on desktop only — this page wants room.
    <div className="flex flex-col gap-14 md:relative md:left-1/2 md:w-[min(66rem,calc(100vw-14rem-5rem))] md:-translate-x-1/2">
      {/* Opening */}
      <header className="flex flex-col items-center gap-3 pt-2 text-center">
        <Eyebrow>Our little universe</Eyebrow>
        <h1 className="font-display text-3xl font-medium text-ink text-balance sm:text-5xl">
          Our story, in <Scribble>little pieces</Scribble>. ♡
        </h1>
        <p className="max-w-md text-ink-soft text-pretty">
          A little collection of everything that makes our story special.
        </p>
        {stats.memories > 0 ? (
          <dl className="mt-1 flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm text-ink-soft">
            <Stat value={stats.memories} label="kenangan" />
            {stats.photos > 0 ? <Stat value={stats.photos} label="foto & video" /> : null}
            {stats.firstDate ? (
              <div className="flex items-baseline gap-1.5">
                <dt className="sr-only">kenangan pertama</dt>
                <dd>
                  sejak <span className="font-medium text-ink">{formatDateLabel(stats.firstDate)}</span>
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <a
            href="#add"
            className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-sm font-medium text-[#4a2b30] shadow-[var(--shadow-lift)] transition hover:brightness-[1.03]"
          >
            + Tambah kenangan
          </a>
          <Link href="/book" className={chip}>📖 Buku Kita</Link>
          <Link href="/capsule" className={chip}>🕰️ Kapsul Waktu</Link>
        </div>
      </header>

      {memories.length === 0 ? (
        <PaperCard className="mx-auto w-full max-w-xl border-dashed text-center">
          <p className="font-hand text-xl text-accent-ink">the story starts here</p>
          <p className="mt-1 text-sm text-ink-soft">
            Tambah kenangan pertama kalian di bawah — momen yang pengen kalian simpan berdua.
          </p>
        </PaperCard>
      ) : (
        <>
          {/* Featured — the one you chose to keep on the front of the journal */}
          <section aria-labelledby="featured" className="flex flex-col gap-4">
            <h2 id="featured" className="font-hand text-2xl text-accent-ink">
              kenangan pilihan
            </h2>
            {featured ? (
              <Featured m={featured} />
            ) : (
              <p className="rounded-2xl border border-dashed border-rule px-5 py-6 text-center text-sm text-ink-soft">
                Belum ada kenangan pilihan. Buka salah satu kenangan, lalu tap ☆ untuk memasangnya di sini.
              </p>
            )}
          </section>

          <section aria-labelledby="pieces" className="flex flex-col gap-4">
            <h2 id="pieces" className="font-display text-2xl font-medium text-ink">
              Little Pieces of Us
            </h2>
            <MemoryGallery
              items={memories.map((m) => ({
                id: m.id,
                title: m.title,
                description: m.description,
                memory_date: m.memory_date,
                dateLabel: m.memory_date ? formatDateLabel(m.memory_date) : null,
                media: m.media.map(({ id, type, url, alt }) => ({ id, type, url, alt })),
                sides: withSides.has(m.id),
              }))}
            />
          </section>

          <section aria-labelledby="story" className="flex flex-col gap-6">
            <h2 id="story" className="font-display text-2xl font-medium text-ink">
              The Story Continues
            </h2>
            {years.map((y) => (
              <div key={y.year} className="flex flex-col gap-4">
                <p className="text-center font-display text-4xl font-medium text-ink-faint md:text-5xl">{y.year}</p>
                {y.months.map((mo) => (
                  <div key={mo.month} className="flex flex-col gap-3">
                    <p className="font-hand text-xl text-accent-ink md:text-center">{monthName(mo.month)}</p>
                    <Trail items={mo.items} />
                  </div>
                ))}
              </div>
            ))}
            {undated.length > 0 ? (
              <div className="flex flex-col gap-3">
                <p className="font-hand text-xl text-accent-ink md:text-center">someday / undated</p>
                <Trail items={undated} />
              </div>
            ) : null}
          </section>
        </>
      )}

      {/* 🍿 Nights we spent watching something together — kept over in
          /watch/history, shown here because they belong to us too. */}
      {watched.length > 0 ? (
        <section className="flex flex-col gap-3 border-t border-rule-soft pt-6">
          <div className="flex items-center justify-between">
            <Eyebrow>🍿 things we watched</Eyebrow>
            <Link href="/watch/history" className="inline-flex min-h-11 items-center text-sm text-accent-ink hover:underline">
              semua →
            </Link>
          </div>
          <ul className="grid gap-2 md:grid-cols-3">
            {watched.map((w) => (
              <li key={w.id}>
                <Link
                  href={`/watch/${w.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-rule bg-paper px-4 py-3 text-sm transition hover:border-accent-ink/40"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-ink">🎬 {w.title}</span>
                    <span className="font-mono text-xs text-ink-faint">
                      {formatDateLabel(w.watchedDate)} · {w.minutes} min
                    </span>
                  </span>
                  <span className="flex-none text-ink-faint">♡</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div id="add" className="mx-auto w-full max-w-xl scroll-mt-24 border-t border-rule-soft pt-6">
        <MemoryComposer spaceId={ctx.spaceId} ownerId={ctx.userId} />
      </div>

      <footer className="pb-4 text-center">
        <p className="font-display text-xl text-ink">And this is still our beginning. ♡</p>
        <p className="mt-1 text-sm text-ink-soft">There are still so many little things waiting to become memories.</p>
      </footer>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="font-display text-lg font-medium text-ink">{value}</span> {label}
      </dd>
    </div>
  );
}

function Featured({ m }: { m: OurMemory }) {
  const cover = m.media[0];
  return (
    <Link
      href={`/us/${m.id}`}
      className="group grid overflow-hidden rounded-3xl border border-rule bg-paper shadow-[var(--shadow-soft)] transition hover:border-accent-ink/40 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
    >
      {cover ? (
        <span className="block aspect-[4/3] overflow-hidden md:aspect-auto md:min-h-80">
          <MemoryThumb m={cover} className="transition duration-700 group-hover:scale-[1.02]" />
        </span>
      ) : null}
      <span className={`flex flex-col justify-center gap-3 p-6 md:p-10 ${cover ? "" : "md:col-span-2 md:items-center md:text-center"}`}>
        {m.memory_date ? <span className="font-mono text-xs text-ink-faint">{formatDateLabel(m.memory_date)}</span> : null}
        <span className="font-display text-2xl font-medium text-ink text-balance md:text-4xl">{m.title}</span>
        {m.description ? (
          <span className="line-clamp-5 max-w-[60ch] whitespace-pre-line leading-relaxed text-ink-soft">
            {m.description}
          </span>
        ) : null}
        <span className="text-sm text-accent-ink">Buka kenangan →</span>
      </span>
    </Link>
  );
}

/** One thin line; desktop zig-zags left/right of a centre line, phone reads down one column. */
function Trail({ items }: { items: OurMemory[] }) {
  return (
    <ol className="relative flex flex-col gap-4 before:absolute before:top-0 before:bottom-0 before:left-[7px] before:w-px before:bg-rule md:before:left-1/2">
      {items.map((m, i) => (
        <li key={m.id} className={`relative pl-8 md:w-1/2 ${i % 2 ? "md:ml-auto md:pl-10" : "md:pr-10 md:pl-0"}`}>
          <span
            aria-hidden
            className={`absolute top-5 left-0 h-[15px] w-[15px] rounded-full border-2 border-accent ${
              m.is_featured ? "bg-accent" : "bg-ground"
            } ${i % 2 ? "md:-left-[7px]" : "md:right-[-8px] md:left-auto"}`}
          />
          <Link
            href={`/us/${m.id}`}
            className="flex items-center gap-3 rounded-2xl border border-rule bg-paper p-3 transition hover:border-accent-ink/40"
          >
            {m.media[0] ? (
              <span className="h-14 w-14 flex-none overflow-hidden rounded-xl">
                <MemoryThumb m={m.media[0]} />
              </span>
            ) : null}
            <span className="min-w-0">
              {m.memory_date ? (
                <span className="block font-mono text-xs text-ink-faint">{formatDateLabel(m.memory_date)}</span>
              ) : null}
              <span className="block truncate font-display text-base font-medium text-ink">{m.title}</span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
