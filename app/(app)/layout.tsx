import Link from "next/link";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getPartner, getSpaceContext, getUser } from "@/lib/auth";
import { countWaiting } from "@/lib/notifications";
import { dispatchDueRemindersQuietly } from "@/lib/tasks/dispatch";
import { dispatchMoonRemindersQuietly } from "@/lib/moon/dispatch";
import { dispatchAdoreNotificationsQuietly } from "@/lib/adore/dispatch";
import { greeting } from "@/lib/greeting";
import { formatInstant, localHour } from "@/lib/date";
import { SideRail } from "@/components/nav/side-rail";
import { BottomNav } from "@/components/nav/bottom-nav";
import { ComfortButton } from "@/components/nav/comfort-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { getTodayTakeover } from "@/lib/takeover/queries";
import { presetCss, showClosing } from "@/lib/takeover/logic";
import { TakeoverLayer } from "@/components/takeover/takeover-layer";
import { getNewestUnseenGlimpse } from "@/lib/glimpse/queries";
import { getFlameData, recordPresence } from "@/lib/flame";
import { GlimpseArrival } from "@/components/glimpse/glimpse-arrival";
import { WidgetLink } from "@/components/native/widget-link";
import { Spotlight } from "@/components/ui/spotlight";
import { Alive } from "@/components/ui/alive";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getSpaceContext();

  // Middleware guarantees a signed-in user here; a missing context means the
  // space hasn't been provisioned yet (setup_space.sql not run).
  if (!ctx) {
    if (!(await getUser())) redirect("/sign-in");
    return <NeedsSetup />;
  }

  // Our Little Flame: opening the app *is* presence — no activity required.
  await recordPresence(ctx.spaceId, ctx.userId, ctx.profile.timezone);

  // Little Things: this app has no always-on worker, so either of you opening
  // it is also when due WhatsApp reminders go out. Deferred past the response
  // so a slow gateway can never hold up a page.
  after(dispatchDueRemindersQuietly);
  after(dispatchMoonRemindersQuietly);
  after(dispatchAdoreNotificationsQuietly);

  const partner = await getPartner(ctx.spaceId, ctx.userId);
  const waiting = await countWaiting(ctx.spaceId, ctx.userId, partner?.id ?? null, ctx.profile.timezone, ctx.role);

  const name = ctx.profile.nickname ?? ctx.profile.display_name;
  const hello = greeting(localHour(ctx.profile.timezone), name);

  // Hari Ini Punya Kamu: on her secret day the whole app is about her.
  const today = await getTodayTakeover(ctx);
  const t = today?.takeover ?? null;
  const usLabel = t ? "Kamu" : undefined;

  // Sekilas: a new photo from them pops up once, with our flame.
  const glimpse = await getNewestUnseenGlimpse(ctx.userId);
  const glimpseStreak = glimpse?.url
    ? (await getFlameData(ctx.spaceId, ctx.userId, partner?.id ?? null, ctx.profile.timezone)).state.streak
    : 0;

  return (
    <div className={`relative z-10 flex min-h-dvh${t ? " takeover" : ""}`}>
      {t ? <style>{presetCss(t.accent)}</style> : null}
      <Spotlight />
      <Alive />
      <div className="contents print:hidden">
        <SideRail appName={t?.app_name} usLabel={usLabel} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center print:hidden justify-between gap-3 px-5 pt-6 pb-2 md:px-10 md:pt-8">
          <p className="min-w-0 font-display text-lg leading-tight font-medium text-ink text-balance md:text-2xl">
            {hello}
          </p>
          <div className="flex flex-none items-center gap-2">
            <Link
              href="/notifications"
              aria-label={
                waiting > 0 ? `${waiting} hal menunggu kamu` : "Tidak ada yang menunggu"
              }
              className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-rule text-ink-soft transition hover:border-accent-ink/40 hover:text-accent-ink"
            >
              <span aria-hidden>🔔</span>
              {waiting > 0 ? (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] text-[#4a2b30]">
                  {waiting > 9 ? "9+" : waiting}
                </span>
              ) : null}
            </Link>
            <ThemeToggle />
            <Link
              href="/profile"
              className="inline-flex h-11 items-center rounded-full border border-rule px-4 text-sm text-ink-soft transition hover:text-accent-ink hover:border-accent-ink/40"
            >
              Profile
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-4 pb-28 md:px-10 md:pb-16 print:max-w-none print:p-0">
          {t ? (
            <TakeoverLayer
              id={t.id}
              notes={t.notes}
              closing={showClosing(today!.hour, t.closing) ? t.closing : null}
              intro={today!.isKeeper}
            />
          ) : null}
          <WidgetLink />
          {glimpse?.url ? (
            <GlimpseArrival
              key={glimpse.id}
              id={glimpse.id}
              url={glimpse.url}
              caption={glimpse.caption}
              fromName={partner?.name ?? "dia"}
              time={formatInstant(glimpse.created_at, ctx.profile.timezone)}
              streak={glimpseStreak}
            />
          ) : null}
          {children}
        </main>
      </div>

      <div className="contents print:hidden">
        <BottomNav usLabel={usLabel} />
        <ComfortButton />
      </div>
    </div>
  );
}

function NeedsSetup() {
  return (
    <main className="relative z-10 mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="font-hand text-2xl text-accent-ink">almost ready…</p>
      <h1 className="mt-3 font-display text-2xl font-medium text-ink text-balance">
        This little place is being prepared for you
      </h1>
      <p className="mt-3 text-ink-soft">
        Your space hasn&apos;t been set up yet. Run{" "}
        <code className="rounded bg-paper-2 px-1.5 py-0.5 font-mono text-sm">
          supabase/setup_space.sql
        </code>{" "}
        once, then come back. ♡
      </p>
      <form action="/auth/sign-out" method="post" className="mt-8">
        <button
          type="submit"
          className="text-sm text-ink-faint underline underline-offset-4 hover:text-ink-soft"
        >
          Sign out
        </button>
      </form>
    </main>
  );
}
