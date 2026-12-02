import Link from "next/link";
import { getSpaceContext } from "@/lib/auth";
import { formatDateLabel, localDateISO } from "@/lib/date";
import { PRESETS, canEdit } from "@/lib/takeover/logic";
import { getKeeper, listTakeovers } from "@/lib/takeover/queries";
import { Eyebrow } from "@/components/ui/eyebrow";

/** Author: the studio list. Keeper: "hari-hari punya kamu" (RLS only returns today and before). */
export default async function TakeoverPage() {
  const ctx = await getSpaceContext();
  if (!ctx) return null;
  const keeper = await getKeeper(ctx.spaceId);
  const today = localDateISO(keeper?.timezone);
  const { ready, list } = await listTakeovers(ctx.spaceId);
  const isAuthor = ctx.role === "author";

  const coming = list.filter((t) => t.day >= today).reverse();
  const past = list.filter((t) => t.day < today || (!isAuthor && t.day === today));

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <Eyebrow>{isAuthor ? "author only" : "hari-hari punya kamu"}</Eyebrow>
        <h1 className="font-display text-3xl font-medium text-ink text-balance">
          {isAuthor ? "Hari Ini Punya Kamu" : "Hari-hari yang punya kamu. ♡"}
        </h1>
        {isAuthor ? (
          <p className="text-ink-soft">
            Pilih satu hari diam-diam. Di hari itu seluruh app berubah jadi tentang {keeper?.name ?? "dia"}.
            Dia nggak akan tahu apa-apa sampai harinya tiba.
          </p>
        ) : null}
      </header>

      {!ready ? (
        <p className="rounded-2xl border border-dashed border-rule p-5 text-sm text-ink-soft">
          Jalankan dulu <code className="font-mono">supabase/migrations/0032_takeover.sql</code> di SQL editor.
        </p>
      ) : null}

      {isAuthor && ready ? (
        <Link
          href="/takeover/new"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-6 font-medium text-[#4a2b30] shadow-[var(--shadow-lift)]"
        >
          + Siapkan satu hari untuknya
        </Link>
      ) : null}

      {isAuthor && coming.length > 0 ? (
        <section className="flex flex-col gap-3">
          <Eyebrow>terjadwal</Eyebrow>
          <ul className="flex flex-col gap-2">
            {coming.map((t) => (
              <Row key={t.id} t={t} href={`/takeover/${t.id}`} badge={t.day === today ? "hari ini" : canEdit(t.day, today) ? "bisa diubah" : null} />
            ))}
          </ul>
        </section>
      ) : null}

      {past.length > 0 ? (
        <section className="flex flex-col gap-3">
          {isAuthor ? <Eyebrow>sudah lewat</Eyebrow> : null}
          <ul className="flex flex-col gap-2">
            {past.map((t) => (
              <Row key={t.id} t={t} href={`/takeover/${t.id}`} />
            ))}
          </ul>
        </section>
      ) : !isAuthor && ready ? (
        <p className="text-ink-soft">Belum ada. ♡</p>
      ) : null}
    </div>
  );
}

function Row({ t, href, badge }: { t: { id: string; day: string; app_name: string; accent: keyof typeof PRESETS }; href: string; badge?: string | null }) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-11 items-center gap-3 rounded-2xl border border-rule bg-paper px-4 py-3 transition hover:border-accent-ink/40"
      >
        <span aria-hidden className="h-4 w-4 flex-none rounded-full" style={{ background: PRESETS[t.accent]?.light.accent }} />
        <span className="min-w-0 flex-1">
          <span className="block font-mono text-xs text-ink-faint">{formatDateLabel(t.day)}</span>
          <span className="block truncate font-display text-ink">{t.app_name}</span>
        </span>
        {badge ? <span className="flex-none rounded-full bg-blush/60 px-2.5 py-0.5 text-xs text-accent-ink">{badge}</span> : null}
      </Link>
    </li>
  );
}
