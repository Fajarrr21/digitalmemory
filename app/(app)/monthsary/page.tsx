import Link from "next/link";
import { getPartner, getSpaceContext } from "@/lib/auth";
import { getMonthRecap } from "@/lib/journey/queries";
import { addDaysISO, formatDateLabel, localDateISO } from "@/lib/date";
import { monthWindow, monthsLabel, monthsaryState } from "@/lib/monthsary";
import { PaperCard } from "@/components/ui/paper-card";
import { Eyebrow } from "@/components/ui/eyebrow";
import { KIND_META, STARTED_ON } from "../journey/journey-config";
import { MonthsaryShareButton } from "./share-button";

export const metadata = { title: "Bulan Kita" };

// ✏️ Satu baris per bulan (bulan ke-1 = index 0). Kalau habis, berputar lagi.
const LINES = [
  "Sebulan yang lalu kita cuma dua orang. Sekarang ada “kita”.",
  "Dua bulan, dan aku masih senang tiap kali namamu muncul.",
  "Tiga bulan. Pelan-pelan, tapi nggak pernah berhenti.",
  "Ternyata nyaman itu bisa sesederhana ini.",
  "Masih kamu. Selalu kamu.",
  "Setengah tahun, dan rasanya baru mulai.",
];

export default async function MonthsaryPage({
  searchParams,
}: {
  searchParams: Promise<{ n?: string }>;
}) {
  const ctx = await getSpaceContext();
  if (!ctx) return null;

  const today = localDateISO(ctx.profile.timezone);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(STARTED_ON)) {
    return <p className="text-ink-soft">Isi dulu STARTED_ON di journey-config ya ♡</p>;
  }
  const state = monthsaryState(STARTED_ON, today);

  if (state.months === 0) {
    return (
      <div className="flex flex-col gap-6">
        <Eyebrow>♡ bulan kita</Eyebrow>
        <h1 className="font-display text-3xl font-medium text-ink">
          {state.next.daysUntil} hari lagi menuju 1 bulan.
        </h1>
        <p className="text-ink-soft">Jalan pelan-pelan aja, nanti juga sampai. ♡</p>
      </div>
    );
  }

  const { n: raw } = await searchParams;
  const n = Math.min(Math.max(Number(raw) || state.months, 1), state.months);
  const { from, to } = monthWindow(STARTED_ON, n);
  const partner = await getPartner(ctx.spaceId, ctx.userId);
  const recap = await getMonthRecap(
    {
      spaceId: ctx.spaceId,
      userId: ctx.userId,
      partnerId: partner?.id ?? null,
      timezone: ctx.profile.timezone,
    },
    from,
    to,
  );

  const c = recap.counts;
  const stats = [
    { emoji: "🔥", value: c.flameDays, label: "hari kita sama-sama datang" },
    { emoji: "💌", value: c.letters, label: "surat" },
    { emoji: "📝", value: c.ratings, label: "hari yang dinilai" },
    { emoji: "🌷", value: c.memories, label: "kenangan" },
    { emoji: "🎬", value: c.watch, label: "nonton bareng" },
    { emoji: "📸", value: c.photos, label: "foto & video" },
  ].filter((s) => s.value > 0);

  const title = monthsLabel(n);
  const line = LINES[(n - 1) % LINES.length];
  const range = `${formatDateLabel(from)} – ${formatDateLabel(addDaysISO(to, -1))}`;
  const me = ctx.profile.nickname || ctx.profile.display_name;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Eyebrow>♡ bulan kita · bulan ke-{n}</Eyebrow>
        <h1 className="mt-2 font-display text-4xl font-medium text-ink">{title}</h1>
        <p className="mt-1 font-mono text-xs text-ink-faint">{range}</p>
        <p className="mt-3 font-hand text-2xl text-accent-ink">{line}</p>
      </div>

      {stats.length > 0 ? (
        <PaperCard>
          <Eyebrow>bulan ini, kita…</Eyebrow>
          <ul className="mt-3 grid grid-cols-2 gap-3">
            {stats.map((s) => (
              <li key={s.label} className="flex flex-col">
                <span className="font-display text-2xl text-ink">
                  {s.emoji} {s.value}
                </span>
                <span className="text-xs text-ink-soft">{s.label}</span>
              </li>
            ))}
          </ul>
        </PaperCard>
      ) : null}

      {recap.highlights.length > 0 ? (
        <section className="flex flex-col gap-2">
          <Eyebrow>jejak bulan ini</Eyebrow>
          <ul className="flex flex-col gap-2">
            {recap.highlights.map((f) => {
              const meta = KIND_META[f.kind];
              const body = (
                <>
                  <span aria-hidden className="text-lg">
                    {meta.emoji}
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm text-ink">
                      {f.label || (f.first ? meta.firstTitle : meta.title)}
                    </span>
                    <span className="font-mono text-[11px] text-ink-faint">
                      {formatDateLabel(f.date)}
                    </span>
                  </span>
                </>
              );
              return (
                <li key={f.id}>
                  {f.href ? (
                    <Link
                      href={f.href}
                      className="flex items-center gap-3 rounded-xl border border-rule bg-paper px-4 py-3 transition hover:border-accent-ink/40"
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 rounded-xl border border-rule bg-paper px-4 py-3">
                      {body}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <p className="text-sm text-ink-soft">Bulan yang tenang. Itu juga nggak apa-apa. ♡</p>
      )}

      <MonthsaryShareButton
        title={title}
        names={`${me} × ${partner?.name ?? "kamu"}`}
        range={range}
        stats={stats.map((s) => `${s.emoji} ${s.value} ${s.label}`)}
        line={line}
      />

      {state.months > 1 ? (
        <nav aria-label="Bulan lain" className="flex flex-wrap gap-2">
          {Array.from({ length: state.months }, (_, i) => i + 1).map((m) => (
            <Link
              key={m}
              href={`/monthsary?n=${m}`}
              aria-current={m === n ? "page" : undefined}
              className={`rounded-full border px-3 py-1 text-xs ${
                m === n ? "border-accent-ink text-accent-ink" : "border-rule text-ink-soft"
              }`}
            >
              {monthsLabel(m)}
            </Link>
          ))}
        </nav>
      ) : null}

      <p className="text-center text-sm text-ink-faint">
        {state.next.daysUntil} hari lagi menuju {monthsLabel(state.next.n)}. ♡
      </p>
    </div>
  );
}
