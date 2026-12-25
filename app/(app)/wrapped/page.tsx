import Link from "next/link";
import { getSpaceContext } from "@/lib/auth";
import { getReadState, wrappedToday } from "@/lib/wrapped/queries";
import { PAGES, homeWrapped, openableYears } from "@/lib/wrapped/logic";
import { PaperCard } from "@/components/ui/paper-card";
import { Eyebrow } from "@/components/ui/eyebrow";
import { STARTED_ON } from "../journey/journey-config";
import { TITLE, coverFor } from "./wrapped-config";

export const metadata = { title: "Our Years Together" };

export default async function WrappedArchivePage() {
  const ctx = await getSpaceContext();
  if (!ctx) return null;
  const today = wrappedToday();
  const years = openableYears(STARTED_ON, today);
  const read = await getReadState(ctx.spaceId, ctx.userId);
  const home = homeWrapped(today, STARTED_ON);
  const first = +STARTED_ON.slice(0, 4);

  return (
    <div className="flex flex-col gap-6">
      <Eyebrow>♡ {TITLE}</Eyebrow>
      <h1 className="font-display text-3xl font-medium text-ink">Our Years Together</h1>
      <p className="text-ink-soft">Satu edisi tiap tahun. Dibuka 25 Desember, dan sejak 1 Januari disimpan apa adanya.</p>

      {home?.kind === "teaser" && (
        <PaperCard>
          <p className="text-ink">
            {home.daysUntil} hari lagi, edisi {home.year} dibuka. ♡
          </p>
        </PaperCard>
      )}

      {years.length === 0 && !home && (
        <p className="text-ink-soft">Belum ada edisi. Yang pertama dibuka 25 Desember.</p>
      )}

      <ul className="flex flex-col gap-3">
        {years.map((y) => {
          const r = read.get(y);
          const c = coverFor(y, first);
          const final = r?.status === "finalized" || today >= `${y + 1}-01-01`;
          const status = r?.completed ? "sudah dibaca" : r && r.lastPage > 0 ? `halaman ${r.lastPage + 1} dari ${PAGES.length}` : "belum dibuka";
          return (
            <li key={y}>
              <Link
                href={`/wrapped/${y}`}
                className="flex items-center gap-4 rounded-2xl p-5 text-[#f4ead9] transition hover:-translate-y-0.5"
                style={{ background: `linear-gradient(135deg, ${c.sky[0]}, ${c.sky[2]})` }}
              >
                <span className="font-display text-5xl font-medium">{y}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-hand text-xl text-[#eda9b2]">{c.line}</span>
                  <span className="block font-mono text-xs text-[#cdbfae]">
                    {final ? "edisi final" : "edisi live"} · {status}
                  </span>
                </span>
                <span aria-hidden>→</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
