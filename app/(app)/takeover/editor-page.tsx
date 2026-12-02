import { redirect } from "next/navigation";
import Link from "next/link";
import type { SpaceContext } from "@/lib/auth";
import { localDateISO } from "@/lib/date";
import { signPaths } from "@/lib/media";
import { defaultAppName } from "@/lib/takeover/logic";
import { getKeeper, type Takeover } from "@/lib/takeover/queries";
import { TakeoverEditor } from "./takeover-editor";

/** Shared by /takeover/new and /takeover/[id] (author, before the day). */
export async function EditorPage({ ctx, existing }: { ctx: SpaceContext; existing?: Takeover }) {
  if (ctx.role !== "author") redirect("/takeover");
  const keeper = await getKeeper(ctx.spaceId);
  const name = keeper?.name ?? "Dia";
  const today = localDateISO(keeper?.timezone);
  const signed = keeper?.avatarPath ? await signPaths([keeper.avatarPath]) : {};

  return (
    // Wider than the shared column on desktop so the live preview sits beside the form.
    <div className="flex flex-col gap-6 md:relative md:left-1/2 md:w-[min(62rem,calc(100vw-14rem-5rem))] md:-translate-x-1/2">
      <Link href="/takeover" className="-ml-2 inline-flex min-h-11 items-center self-start px-2 text-sm text-ink-soft hover:text-accent-ink">
        ← Hari Ini Punya Kamu
      </Link>
      <h1 className="font-display text-3xl font-medium text-ink">
        {existing ? "Ubah harinya" : `Satu hari untuk ${name}`}
      </h1>
      <TakeoverEditor
        id={existing?.id}
        minDay={today}
        keeperName={name}
        avatarUrl={keeper?.avatarPath ? (signed[keeper.avatarPath] ?? null) : null}
        initial={{
          day: existing?.day ?? "",
          app_name: existing?.app_name ?? defaultAppName(name),
          accent: existing?.accent ?? "rose",
          greeting: existing?.greeting ?? "",
          notes: existing?.notes ?? {},
          closing: existing?.closing ?? "",
        }}
      />
    </div>
  );
}
