import Link from "next/link";
import { getPartner, getSpaceContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getOurMemories, type OurMemory } from "@/lib/our-memories";
import { addDaysISO, formatDateLabel, localDateISO } from "@/lib/date";
import { daysTogether } from "@/lib/journey/logic";
import { monthWindow, monthsaryState } from "@/lib/monthsary";
import { STARTED_ON } from "../journey/journey-config";
import { PrintButton } from "./print-button";

export const metadata = { title: "Buku Kita" };

type Letter = { id: string; title: string | null; body: string; from: string; date: string };

/**
 * 📖 Buku Kita — every month of us as a printable book: memories (with both
 * sides, as far as RLS lets the viewer read them) and the letters. "Simpan
 * PDF" is just the browser's print dialog; print CSS in globals.css forces
 * the light palette and one page per month.
 */
export default async function BookPage() {
  const ctx = await getSpaceContext();
  if (!ctx) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(STARTED_ON)) {
    return <p className="text-ink-soft">Isi dulu STARTED_ON di journey-config ya ♡</p>;
  }
  const today = localDateISO(ctx.profile.timezone);
  const supabase = await createClient();
  const [partner, memories, letters, sides] = await Promise.all([
    getPartner(ctx.spaceId, ctx.userId),
    getOurMemories(ctx.spaceId),
    supabase
      .from("direct_letters")
      .select("id, sender_id, recipient_id, title, body, status, created_at")
      .eq("space_id", ctx.spaceId)
      .order("created_at", { ascending: true })
      .limit(1000),
    supabase.from("memory_sides").select("memory_id, author_id, body").eq("space_id", ctx.spaceId),
  ]);

  const me = ctx.profile.nickname || ctx.profile.display_name;
  const them = partner?.name ?? "Dia";
  const nameOf = (uid: string) => (uid === ctx.userId ? me : them);
  const day = (ts: string) => localDateISO(ctx.profile.timezone, new Date(ts));

  // A letter still sealed for me keeps its secret in the book too.
  const readable: Letter[] = (letters.data ?? [])
    .filter((l) => !(l.status === "sealed" && l.recipient_id === ctx.userId))
    .map((l) => ({ id: l.id, title: l.title, body: l.body, from: nameOf(l.sender_id), date: day(l.created_at) }));

  const months = monthsaryState(STARTED_ON, today).months + 1; // include the month in progress
  const chapters = Array.from({ length: months }, (_, i) => {
    const { from, to } = monthWindow(STARTED_ON, i + 1);
    return {
      n: i + 1,
      from,
      to,
      memories: memories.filter((m) => m.memory_date && m.memory_date >= from && m.memory_date < to),
      letters: readable.filter((l) => l.date >= from && l.date < to),
    };
  }).filter((c) => c.memories.length + c.letters.length > 0);
  const earlier = memories.filter((m) => m.memory_date && m.memory_date < STARTED_ON);
  const undated = memories.filter((m) => !m.memory_date);
  const sidesOf = (id: string) => (sides.data ?? []).filter((s) => s.memory_id === id);

  return (
    <article className="flex flex-col gap-10">
      <div className="flex items-center justify-between print:hidden">
        <Link href="/us" className="text-sm text-ink-faint hover:text-accent-ink">
          ← Our Little Universe
        </Link>
        <PrintButton />
      </div>

      <section className="book-page flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-faint">a little book of</p>
        <h1 className="font-display text-5xl font-medium text-ink">Buku Kita</h1>
        <p className="font-hand text-2xl text-accent-ink">
          {me} &amp; {them}
        </p>
        <p className="font-mono text-xs text-ink-faint">
          sejak {formatDateLabel(STARTED_ON)} · {daysTogether(STARTED_ON, today)} hari
        </p>
      </section>

      {earlier.length > 0 ? (
        <Chapter title="Sebelum semuanya" sub="yang terjadi sebelum kita jadi kita">
          {earlier.map((m) => (
            <Memory key={m.id} m={m} sides={sidesOf(m.id)} nameOf={nameOf} />
          ))}
        </Chapter>
      ) : null}

      {chapters.map((c) => (
        <Chapter
          key={c.n}
          title={`Bulan ke-${c.n}`}
          sub={`${formatDateLabel(c.from)} – ${c.n < months ? formatDateLabel(addDaysISO(c.to, -1)) : "sekarang"}`}
        >
          {c.memories.map((m) => (
            <Memory key={m.id} m={m} sides={sidesOf(m.id)} nameOf={nameOf} />
          ))}
          {c.letters.map((l) => (
            <div key={l.id} className="rounded-xl border border-rule p-4">
              <p className="font-mono text-[11px] text-ink-faint">
                💌 dari {l.from} · {formatDateLabel(l.date)}
              </p>
              {l.title ? <p className="mt-1 font-display text-lg text-ink">{l.title}</p> : null}
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-soft">{l.body}</p>
            </div>
          ))}
        </Chapter>
      ))}

      {undated.length > 0 ? (
        <Chapter title="Tanpa tanggal" sub="yang tetap kita simpan">
          {undated.map((m) => (
            <Memory key={m.id} m={m} sides={sidesOf(m.id)} nameOf={nameOf} />
          ))}
        </Chapter>
      ) : null}

      <section className="flex flex-col items-center gap-2 py-10 text-center">
        <p className="font-hand text-2xl text-accent-ink">bersambung… ♡</p>
        <p className="font-mono text-xs text-ink-faint">halaman berikutnya masih kita tulis.</p>
      </section>
    </article>
  );
}

function Chapter({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="book-page flex flex-col gap-5">
      <header className="border-b border-rule pb-3">
        <h2 className="font-display text-3xl font-medium text-ink">{title}</h2>
        <p className="font-mono text-xs text-ink-faint">{sub}</p>
      </header>
      {children}
    </section>
  );
}

function Memory({
  m,
  sides,
  nameOf,
}: {
  m: OurMemory;
  sides: { author_id: string; body: string }[];
  nameOf: (uid: string) => string;
}) {
  const photo = m.media.find((x) => x.type === "image" && x.url);
  return (
    <div className="flex flex-col gap-2">
      {m.memory_date ? (
        <p className="font-mono text-[11px] uppercase tracking-wide text-accent-ink">{formatDateLabel(m.memory_date)}</p>
      ) : null}
      <h3 className="font-display text-xl text-ink">🌷 {m.title}</h3>
      {photo?.url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo.url} alt={photo.alt ?? ""} className="max-h-96 w-full rounded-xl object-cover" />
      ) : null}
      {m.description ? <p className="whitespace-pre-line leading-relaxed text-ink-soft">{m.description}</p> : null}
      {sides.map((s) => (
        <blockquote key={s.author_id} className="border-l-2 border-accent pl-3 text-sm text-ink-soft">
          <span className="font-mono text-[11px] text-ink-faint">versi {nameOf(s.author_id)}</span>
          <p className="whitespace-pre-line">{s.body}</p>
        </blockquote>
      ))}
    </div>
  );
}
