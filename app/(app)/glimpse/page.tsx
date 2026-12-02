import { getPartner, getSpaceContext } from "@/lib/auth";
import { formatDateLabel, formatInstant } from "@/lib/date";
import { getGlimpses } from "@/lib/glimpse/queries";
import { groupByDay } from "@/lib/glimpse/logic";
import { Eyebrow } from "@/components/ui/eyebrow";
import { GlimpseComposer } from "./glimpse-composer";
import { DeleteGlimpse } from "./delete-glimpse";
import { PushPrompt } from "@/components/native/push-prompt";

export const metadata = { title: "Sekilas" };

export default async function GlimpsePage() {
  const ctx = await getSpaceContext();
  if (!ctx) return null;
  const [partner, glimpses] = await Promise.all([getPartner(ctx.spaceId, ctx.userId), getGlimpses(ctx.spaceId)]);
  const them = partner?.name ?? "dia";
  const days = glimpses ? groupByDay(glimpses, ctx.profile.timezone) : [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Eyebrow>📷 sekilas</Eyebrow>
        <h1 className="mt-2 font-display text-3xl font-medium text-ink text-balance">Sekilas harimu, buat {them}.</h1>
        <p className="mt-1 text-ink-soft">Satu foto kecil, langsung muncul di layarnya. Nggak perlu bagus.</p>
      </div>

      {glimpses === null ? (
        <p className="text-sm text-ink-soft">Jalankan migration 0033 dulu di SQL editor ya ♡</p>
      ) : (
        <>
          <PushPrompt partnerName={them} />
          <GlimpseComposer spaceId={ctx.spaceId} selfId={ctx.userId} partnerName={them} />

          {days.length === 0 ? (
            <p className="text-center font-hand text-xl text-ink-soft">belum ada sekilas. kirim yang pertama? ♡</p>
          ) : (
            days.map(({ day, items }) => (
              <section key={day} aria-label={formatDateLabel(day)} className="flex flex-col gap-3">
                <h2 className="font-hand text-2xl text-accent-ink">{formatDateLabel(day)}</h2>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {items.map((g) => {
                    const mine = g.sender_id === ctx.userId;
                    return (
                      <li key={g.id} className="flex flex-col rounded-sm bg-white p-2 pb-3 shadow-[var(--shadow-lift)]">
                        {g.url ? (
                          /* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */
                          <img src={g.url} alt={g.caption ?? "Foto sekilas"} loading="lazy" className="aspect-square w-full object-cover" />
                        ) : (
                          <div className="aspect-square w-full bg-paper-2" />
                        )}
                        {g.caption ? <p className="mt-1.5 font-hand text-lg leading-tight text-[#4a2b30]">{g.caption}</p> : null}
                        <p className="mt-1 flex items-center justify-between gap-2 font-mono text-[11px] text-[#776b64]">
                          <span>
                            {mine ? `kamu → ${them}` : `${them} → kamu`} · {formatInstant(g.created_at, ctx.profile.timezone).split(" · ")[1]}
                            {mine && g.seen_at ? " · dilihat ✓" : ""}
                          </span>
                          {mine ? <DeleteGlimpse id={g.id} /> : null}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </div>
  );
}
