import Link from "next/link";
import { notFound } from "next/navigation";
import { getSpaceContext } from "@/lib/auth";
import { formatDateLabel, localDateISO } from "@/lib/date";
import { signPaths } from "@/lib/media";
import { canEdit } from "@/lib/takeover/logic";
import { getKeeper, getTakeover } from "@/lib/takeover/queries";
import { TakeoverPreview } from "@/components/takeover/preview";
import { EditorPage } from "../editor-page";

/** Author before the day → editor. Otherwise (and always for her) → the day as she saw it. */
export default async function TakeoverDayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const ctx = await getSpaceContext();
  if (!ctx) return null;

  const t = await getTakeover(ctx.spaceId, id); // RLS: she can't load a coming one
  if (!t) notFound();
  const keeper = await getKeeper(ctx.spaceId);
  if (ctx.role === "author" && canEdit(t.day, localDateISO(keeper?.timezone))) {
    return <EditorPage ctx={ctx} existing={t} />;
  }
  const signed = keeper?.avatarPath ? await signPaths([keeper.avatarPath]) : {};

  return (
    <div className="flex flex-col gap-6">
      <Link href="/takeover" className="-ml-2 inline-flex min-h-11 items-center self-start px-2 text-sm text-ink-soft hover:text-accent-ink">
        ← {ctx.role === "author" ? "Hari Ini Punya Kamu" : "hari-hari punya kamu"}
      </Link>
      <p className="text-center font-mono text-sm text-ink-faint">{formatDateLabel(t.day)}</p>
      <TakeoverPreview
        appName={t.app_name}
        accent={t.accent}
        greeting={t.greeting}
        notes={t.notes}
        closing={t.closing}
        name={keeper?.name ?? "Dia"}
        avatarUrl={keeper?.avatarPath ? (signed[keeper.avatarPath] ?? null) : null}
      />
    </div>
  );
}
