import Link from "next/link";
import { notFound } from "next/navigation";
import { getPartner, getSpaceContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signPaths } from "@/lib/media";
import { formatDateLabel, localDateISO } from "@/lib/date";
import { daysTogether } from "@/lib/journey/logic";
import { Eyebrow } from "@/components/ui/eyebrow";
import { PaperCard } from "@/components/ui/paper-card";
import { AddItem } from "./add-item";
import { CapsuleItems, type ShownItem } from "./capsule-items";
import { OpenCapsule } from "./open-capsule";

export default async function CapsuleDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const ctx = await getSpaceContext();
  if (!ctx) return null;
  const supabase = await createClient();
  const { data: capsule } = await supabase
    .from("time_capsules")
    .select("id, title, open_on, opened_at, created_by")
    .eq("id", id)
    .maybeSingle();
  if (!capsule) notFound();

  const today = localDateISO(ctx.profile.timezone);
  const [partner, { data: items }, { data: counts }] = await Promise.all([
    getPartner(ctx.spaceId, ctx.userId),
    // RLS: before opening this is only MY items; after, both of ours.
    supabase
      .from("capsule_items")
      .select("id, author_id, kind, body, photo_path, audio_path, audio_seconds, created_at")
      .eq("capsule_id", id)
      .order("created_at", { ascending: true }),
    supabase.rpc("capsule_counts", { p_space: ctx.spaceId }),
  ]);
  const signed = await signPaths(
    (items ?? []).flatMap((i) => [i.photo_path, i.audio_path]).filter((p): p is string => !!p),
    3600,
  );
  const them = partner?.name ?? "Dia";
  const name = (uid: string) => (uid === ctx.userId ? "Kamu" : them);
  const shown: ShownItem[] = (items ?? []).map((i) => ({
    id: i.id,
    mine: i.author_id === ctx.userId,
    who: name(i.author_id),
    kind: i.kind,
    body: i.body,
    photoUrl: i.photo_path ? (signed[i.photo_path] ?? null) : null,
    audioUrl: i.audio_path ? (signed[i.audio_path] ?? null) : null,
    audioSeconds: i.audio_seconds,
  }));
  const theirCount = (counts ?? [])
    .filter((c) => c.capsule_id === id && c.author_id !== ctx.userId)
    .reduce((a, c) => a + c.n, 0);
  const opened = !!capsule.opened_at;
  const ready = !opened && capsule.open_on <= today;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/capsule" className="text-sm text-ink-faint hover:text-accent-ink">
          ← Kapsul Waktu
        </Link>
        <Eyebrow className="mt-4">
          {opened ? "📜 dibuka" : "🔒 disegel"} · {formatDateLabel(capsule.open_on)}
        </Eyebrow>
        <h1 className="mt-2 font-display text-3xl font-medium text-ink text-balance">{capsule.title}</h1>
      </div>

      {opened ? (
        <OpenCapsule id={id} opened>
          <CapsuleItems items={shown} capsuleId={id} sealed={false} />
        </OpenCapsule>
      ) : ready ? (
        <OpenCapsule id={id} opened={false} />
      ) : (
        <>
          <PaperCard className="text-center">
            <p className="text-4xl" aria-hidden>
              🕰️
            </p>
            <p className="mt-2 font-display text-xl text-ink">
              {daysTogether(today, capsule.open_on) - 1} hari lagi
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              Di dalamnya: {shown.length} darimu · {theirCount} dari {them} 🤫
            </p>
          </PaperCard>
          <AddItem capsuleId={id} spaceId={ctx.spaceId} selfId={ctx.userId} />
          {shown.length > 0 ? (
            <section className="flex flex-col gap-2">
              <Eyebrow>yang sudah kamu masukkan</Eyebrow>
              <CapsuleItems items={shown} capsuleId={id} sealed />
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
