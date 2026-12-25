import { notFound } from "next/navigation";
import { getPartner, getSpaceContext } from "@/lib/auth";
import { getWrapped } from "@/lib/wrapped/queries";
import { STARTED_ON } from "../../journey/journey-config";
import { TITLE } from "../wrapped-config";
import { WrappedStory } from "./story";

export const metadata = { title: TITLE };

export default async function WrappedYearPage({ params }: { params: Promise<{ year: string }> }) {
  const { year: raw } = await params;
  if (!/^\d{4}$/.test(raw)) notFound();
  const ctx = await getSpaceContext();
  if (!ctx) return null;
  const partner = await getPartner(ctx.spaceId, ctx.userId);
  let data;
  try {
    data = await getWrapped({
      spaceId: ctx.spaceId,
      me: { id: ctx.userId, name: ctx.profile.nickname || ctx.profile.display_name, timezone: ctx.profile.timezone },
      partner,
      year: +raw,
    });
  } catch (e) {
    console.error("[wrapped]", e);
    return <p className="text-ink-soft">Edisi ini belum bisa dibuka. Sudah jalankan migration 0035?</p>;
  }
  if (!data) notFound();
  return <WrappedStory data={data} firstYear={+STARTED_ON.slice(0, 4)} />;
}
