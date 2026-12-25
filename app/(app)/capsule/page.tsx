import Link from "next/link";
import { getPartner, getSpaceContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateLabel, localDateISO } from "@/lib/date";
import { daysTogether } from "@/lib/journey/logic";
import { PaperCard } from "@/components/ui/paper-card";
import { Eyebrow } from "@/components/ui/eyebrow";
import { NewCapsule } from "./new-capsule";

export const metadata = { title: "Kapsul Waktu" };

export default async function CapsulePage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string; title?: string }>;
}) {
  const { open, title } = await searchParams;
  const ctx = await getSpaceContext();
  if (!ctx) return null;
  const today = localDateISO(ctx.profile.timezone);
  const supabase = await createClient();
  const [partner, { data: capsules, error }, { data: counts }] = await Promise.all([
    getPartner(ctx.spaceId, ctx.userId),
    supabase
      .from("time_capsules")
      .select("id, title, open_on, opened_at")
      .eq("space_id", ctx.spaceId)
      .order("open_on", { ascending: true }),
    supabase.rpc("capsule_counts", { p_space: ctx.spaceId }),
  ]);
  const total = (id: string) => (counts ?? []).filter((c) => c.capsule_id === id).reduce((a, c) => a + c.n, 0);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Eyebrow>🕰️ kapsul waktu</Eyebrow>
        <h1 className="mt-2 font-display text-3xl font-medium text-ink text-balance">
          Untuk kita, di suatu hari nanti.
        </h1>
        <p className="mt-1 text-ink-soft">
          Isi bareng sekarang — surat, foto, suara, harapan. Disegel sampai tanggalnya tiba. Bahkan kamu nggak
          bisa lihat isian {partner?.name ?? "dia"} sebelum dibuka. 🤫
        </p>
      </div>

      {error ? (
        <p className="text-sm text-ink-soft">Jalankan migration 0031 dulu di SQL editor ya ♡</p>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {(capsules ?? []).map((c) => {
              const ready = !c.opened_at && c.open_on <= today;
              const left = daysTogether(today, c.open_on) - 1;
              return (
                <li key={c.id}>
                  <Link href={`/capsule/${c.id}`} className="group block">
                    <PaperCard className="transition group-hover:-translate-y-0.5">
                      <Eyebrow>
                        {c.opened_at ? "📜 sudah dibuka" : ready ? "✨ sudah bisa dibuka!" : `🔒 ${left} hari lagi`}
                      </Eyebrow>
                      <p className="mt-2 font-display text-xl text-ink">{c.title}</p>
                      <p className="mt-1 text-sm text-ink-soft">
                        {formatDateLabel(c.open_on)} · {total(c.id)} hal di dalamnya
                      </p>
                    </PaperCard>
                  </Link>
                </li>
              );
            })}
          </ul>
          <NewCapsule today={today} openOn={open} title={title} />
        </>
      )}
    </div>
  );
}
