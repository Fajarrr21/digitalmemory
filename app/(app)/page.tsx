import Link from "next/link";
import { getSpaceContext, getPartner } from "@/lib/auth";
import { getAwayStatus, isJustBack } from "@/lib/meanwhile";
import { getFlameData } from "@/lib/flame";
import { signPaths } from "@/lib/media";
import { MilestoneCelebration } from "@/components/flame/milestone-celebration";
import { awayInfo } from "./meanwhile/meanwhile-config";
import { formatDateLabel, localDateISO, localHour } from "@/lib/date";
import { daypart } from "@/lib/greeting";
import { resolveDailyLetter } from "@/lib/letters";
import { getDayActivities } from "@/lib/activities";
import { getForYouMessages } from "@/lib/for-you";
import { getTasks } from "@/lib/tasks/queries";
import { dueLabel, upcomingTasks } from "@/lib/tasks/logic";
import { getLiveRoom } from "@/lib/watch/queries";
import { getHoldGlance } from "@/lib/hold/queries";
import { countStayUnopened } from "@/lib/stay/queries";
import { countWordsWaiting } from "@/lib/words/queries";
import { countAdoreUnopened } from "@/lib/adore/queries";
import { getMoonData, getPartnerMoon, isCareActive } from "@/lib/moon/queries";
import { WATCH_INVITATION } from "./watch/watch-config";
import { getJourneyGlance } from "@/lib/journey/queries";
import { footprintsSince, daysTogether, pickRemember } from "@/lib/journey/logic";
import { KIND_META, STARTED_ON } from "./journey/journey-config";
import { addDaysISO } from "@/lib/date";
import { CELEBRATE_DAYS, monthsLabel, monthsaryState } from "@/lib/monthsary";
import { createClient } from "@/lib/supabase/server";
import { PaperCard } from "@/components/ui/paper-card";
import { Eyebrow } from "@/components/ui/eyebrow";
import { MemoryCard } from "@/components/memory/memory-card";
import { encouragementFor } from "./today/rating-config";

export default async function HomePage() {
  const ctx = await getSpaceContext();
  if (!ctx) return null; // layout handles the pre-setup state

  const today = localDateISO(ctx.profile.timezone);
  const resolved = await resolveDailyLetter(ctx.spaceId, ctx.userId);

  const supabase = await createClient();
  const [{ data: rating }, memories, forYou, partner] = await Promise.all([
    supabase
      .from("daily_ratings")
      .select("score")
      .eq("user_id", ctx.userId)
      .eq("rating_date", today)
      .maybeSingle(),
    getDayActivities(ctx.userId, today),
    getForYouMessages(ctx.spaceId),
    getPartner(ctx.spaceId, ctx.userId),
  ]);
  const partnerAway = partner ? await getAwayStatus(ctx.spaceId, partner.id) : null;

  // Little Things: what's still waiting on YOU (yours + the shared ones).
  const memberIds = [ctx.userId, ...(partner ? [partner.id] : [])];
  const coming = upcomingTasks(await getTasks(ctx.spaceId), memberIds, today).filter(
    (t) => t.assignedTo === null || t.assignedTo === ctx.userId,
  );

  // Our Little Flame: milestone popup data (photos + streak) for this visit.
  const flame = await getFlameData(
    ctx.spaceId,
    ctx.userId,
    partner?.id ?? null,
    ctx.profile.timezone,
  );
  const { data: partnerProfile } = partner
    ? await supabase.from("profiles").select("avatar_path").eq("id", partner.id).maybeSingle()
    : { data: null };
  const avatarPaths = [ctx.profile.avatar_path, partnerProfile?.avatar_path].filter(
    (p): p is string => !!p,
  );
  const signedAvatars = await signPaths(avatarPaths);

  // The Meanwhile card adapts to the partner's manual away status.
  let meanwhileEyebrow = "meanwhile…";
  let meanwhileTitle = "Something is waiting for you.";
  let meanwhileSub = "We're probably doing our own things right now.";
  if (partner && partnerAway?.active) {
    const info = awayInfo(partnerAway.kind);
    meanwhileEyebrow = `${info.emoji} ${partner.name} ${info.doing}`;
    meanwhileTitle = "Meanwhile, there's something for you.";
    meanwhileSub = "Go have your own little moment. ♡";
  } else if (partner && isJustBack(partnerAway)) {
    meanwhileEyebrow = `${partner.name} is back ♡`;
    meanwhileTitle = "Did you have your little moment?";
    meanwhileSub = "There's still something waiting, if not.";
  }

  // Hold: only THAT something is waiting — never what it's about.
  const hold = await getHoldGlance(ctx.userId);
  const them = partner?.name ?? "Dia";
  let holdEyebrow = "🫧 if i could hold your feelings";
  let holdTitle = "Kamu nggak harus baik-baik saja untuk tetap disayang.";
  let holdSub = "Aku butuh ditemani →";
  let holdHref = "/hold";
  if (hold.waitingForMe > 0) {
    holdEyebrow = `🫧 dari ${them}`;
    holdTitle = "Ada ruang kecil yang menunggumu.";
    holdSub = "Datang kalau kamu sempat. ♡";
  } else if (hold.mine) {
    holdEyebrow = "🫧 ruangmu";
    holdTitle =
      hold.mine.status === "responded"
        ? `${them} sudah hadir di sini. ♡`
        : "Ruangmu masih terbuka.";
    holdSub = "Lihat →";
    holdHref = `/hold/${hold.mine.id}`;
  }

  // stay, my love.: only THAT something is waiting on the bedside table.
  const stayUnopened = await countStayUnopened(ctx.userId);

  // little words.: how many little words wait to be opened (null = not set up).
  const wordsWaiting = await countWordsWaiting(ctx.userId);

  // the way i adore you.: unopened notes for her (null = migration 0023 not run).
  const adoreUnopened = await countAdoreUnopened(ctx.spaceId);

  // her little moon.: hers = her own status; his = ONLY what she sent/allowed.
  let moon: { eyebrow: string; title: string; sub: string; warm: boolean } | null = null;
  if (ctx.role === "keeper") {
    const m = await getMoonData(ctx.userId, ctx.profile.timezone);
    if (m.ready) {
      const s = m.summary;
      moon = {
        eyebrow: "☾ her little moon.",
        title: s.onPeriod
          ? `Menstruasi hari ke-${s.cycleDay}. Pelan-pelan hari ini, ya.`
          : s.cycleDay
            ? `Hari ke-${s.cycleDay} siklusmu.`
            : "Mengenal tubuhmu sendiri, pelan-pelan.",
        sub: m.todayCheckin ? "Check-in hari ini sudah ada ♡ →" : "How is your body today? →",
        warm: s.onPeriod,
      };
    }
  } else {
    const { ready, view } = await getPartnerMoon(ctx.spaceId, ctx.userId);
    const asking = view.care.find((c) => isCareActive(c) && !c.acked_at);
    if (ready && (asking || view.headsUpNow)) {
      moon = {
        eyebrow: `☾ dari ${them}`,
        title: asking ? `${them} ingin sedikit perhatianmu.` : `Mungkin beberapa hari ini ${them} butuh perhatian lebih.`,
        sub: "Lihat →",
        warm: true,
      };
    }
  }

  // Watch Together: if something is already on, the card becomes a way in.
  const liveRoom = await getLiveRoom(ctx.spaceId);
  const inRoom = !!liveRoom && (liveRoom.hostId === ctx.userId || liveRoom.guestId === ctx.userId);
  const roomWaitsForMe = !!liveRoom && liveRoom.hostId !== ctx.userId && !liveRoom.guestId;

  // Sejauh Ini, Kita: the road gets longer by itself — a glance at its tip.
  const journey = await getJourneyGlance(
    {
      spaceId: ctx.spaceId,
      userId: ctx.userId,
      partnerId: partner?.id ?? null,
      timezone: ctx.profile.timezone,
    },
    STARTED_ON,
  );
  const journeyTip = journey.road.slice(-7).map((f) => KIND_META[f.kind].emoji);
  const newThisWeek = footprintsSince(journey.road, addDaysISO(today, -6)).length;

  // Kapsul Waktu: is one ready to open today? (error = migration 0031 not run → no chip)
  const { data: capsules, error: capsuleErr } = await supabase
    .from("time_capsules")
    .select("id, open_on")
    .eq("space_id", ctx.spaceId)
    .is("opened_at", null);
  const capsuleReady = (capsules ?? []).find((c) => c.open_on <= today);

  // Ingat ini?: one old footprint resurfaces, the same one all day.
  const remember = pickRemember(journey.road, today);

  // Bulan kita: a big card on the monthsary and the two days after, a chip otherwise.
  const monthsary = /^\d{4}-\d{2}-\d{2}$/.test(STARTED_ON) ? monthsaryState(STARTED_ON, today) : null;
  const celebrating =
    !!monthsary && monthsary.daysSince !== null && monthsary.daysSince < CELEBRATE_DAYS;

  const isEvening = ["evening", "night"].includes(daypart(localHour(ctx.profile.timezone)));
  const unopenedForYou =
    ctx.role === "keeper" ? forYou.filter((m) => m.opened_at === null).length : 0;
  const showReflect = isEvening;

  // Copy for the letter card, tuned to who's looking and whether it's been read.
  let letterEyebrow = "a letter is waiting";
  let letterTitle = "You have a letter today.";
  let letterSub = "Open it when you're ready. ♡";
  if (resolved) {
    if (!resolved.isRecipient) {
      letterEyebrow = "for her";
      letterTitle = "Today's letter is ready.";
      letterSub = "She'll find it waiting when she opens her day.";
    } else if (resolved.letter.status === "opened") {
      letterEyebrow = "today's letter";
      letterTitle = "You've read today's letter.";
      letterSub = "Want to read it once more? ♡";
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <MilestoneCelebration
        streak={flame.state.streak}
        youName={ctx.profile.nickname || ctx.profile.display_name}
        partnerName={partner?.name ?? "Dia"}
        youAvatarUrl={
          ctx.profile.avatar_path ? (signedAvatars[ctx.profile.avatar_path] ?? null) : null
        }
        partnerAvatarUrl={
          partnerProfile?.avatar_path
            ? (signedAvatars[partnerProfile.avatar_path] ?? null)
            : null
        }
      />

      <p className="font-mono text-sm text-ink-faint">{formatDateLabel(today)}</p>

      {/* Daily Letter — the first thing she should reach for */}
      <Link href="/letter" className="group block">
        <PaperCard
          lift
          className="relative overflow-hidden bg-gradient-to-br from-blush/50 to-paper transition group-hover:-translate-y-0.5"
        >
          <Eyebrow>{letterEyebrow}</Eyebrow>
          <p className="mt-3 font-display text-2xl font-medium text-ink text-balance">
            {letterTitle}
          </p>
          <p className="mt-1 text-ink-soft">{letterSub}</p>
          <span
            aria-hidden
            className="pointer-events-none absolute -right-3 -bottom-3 text-7xl opacity-15 transition group-hover:scale-105"
          >
            💌
          </span>
        </PaperCard>
      </Link>

      {/* Today's feeling + memory */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/today" className="group block">
          <PaperCard className="h-full transition group-hover:-translate-y-0.5">
            <Eyebrow>how was your day?</Eyebrow>
            {rating ? (
              <>
                <p className="mt-3 font-display text-lg font-medium text-ink">
                  Today · <span className="text-accent-ink">{rating.score}</span>/10
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                  {encouragementFor(rating.score, today)}
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 font-display text-lg font-medium text-ink">Rate today</p>
                <p className="mt-1 text-sm text-ink-soft">A number, and the why behind it.</p>
              </>
            )}
          </PaperCard>
        </Link>

        <Link href="/today" className="group block">
          <PaperCard className="h-full transition group-hover:-translate-y-0.5">
            <Eyebrow>keep something</Eyebrow>
            <p className="mt-3 font-display text-lg font-medium text-ink">
              Add a memory
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              A photo, a video, a little story.
            </p>
          </PaperCard>
        </Link>
      </div>

      {/* Little Things — so you don't have to keep everything in your head */}
      <Link href={coming.length > 0 ? "/tasks" : "/tasks?new=1"} className="group block">
        <PaperCard className="relative overflow-hidden transition group-hover:-translate-y-0.5">
          <Eyebrow>📝 little things</Eyebrow>
          {coming.length > 0 ? (
            <>
              <p className="mt-3 font-display text-lg font-medium text-ink">
                {coming.length === 1
                  ? "One thing coming up"
                  : `${coming.length} things coming up`}
              </p>
              <ul className="mt-2 flex flex-col gap-1 text-sm text-ink-soft">
                {coming.slice(0, 3).map((t) => (
                  <li key={t.id} className="flex items-baseline gap-2">
                    <span className="truncate">
                      • {t.emoji ?? "📝"} {t.title}
                    </span>
                    <span className="flex-none font-mono text-[11px] text-ink-faint">
                      {dueLabel(t.dueDate, today)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-accent-ink">See what&apos;s coming →</p>
            </>
          ) : (
            <>
              <p className="mt-3 font-display text-lg font-medium text-ink">
                Nothing waiting for you. ♡
              </p>
              <p className="mt-1 text-sm text-ink-soft">Add something →</p>
            </>
          )}
          <span
            aria-hidden
            className="pointer-events-none absolute -right-2 -bottom-3 text-6xl opacity-10 transition group-hover:scale-105"
          >
            📝
          </span>
        </PaperCard>
      </Link>

      {/* Meanwhile — a little something while we're doing our own things */}
      <Link href="/meanwhile" className="group block">
        <PaperCard className="relative overflow-hidden transition group-hover:-translate-y-0.5">
          <Eyebrow>{meanwhileEyebrow}</Eyebrow>
          <p className="mt-3 font-display text-lg font-medium text-ink">{meanwhileTitle}</p>
          <p className="mt-1 text-sm text-ink-soft">{meanwhileSub}</p>
          <span
            aria-hidden
            className="pointer-events-none absolute -right-2 -bottom-3 text-6xl opacity-10 transition group-hover:scale-105"
          >
            🌙
          </span>
        </PaperCard>
      </Link>

      {/* 🫧 If I Could Hold Your Feelings */}
      {hold.ready ? (
        <Link href={holdHref} className="group block">
          <PaperCard
            className={
              hold.waitingForMe > 0
                ? "relative overflow-hidden bg-gradient-to-br from-[#3a2436]/15 via-blush/40 to-paper transition group-hover:-translate-y-0.5"
                : "relative overflow-hidden transition group-hover:-translate-y-0.5"
            }
          >
            <Eyebrow>{holdEyebrow}</Eyebrow>
            <p className="mt-3 font-display text-lg font-medium text-ink text-balance">{holdTitle}</p>
            <p className="mt-1 text-sm text-ink-soft">{holdSub}</p>
            <span
              aria-hidden
              className="pointer-events-none absolute -right-1 -bottom-2 h-16 w-16 rounded-full bg-[radial-gradient(circle,#fff3e4_0%,#f4c7cf_35%,transparent_70%)] opacity-60 transition group-hover:scale-105"
            />
          </PaperCard>
        </Link>
      ) : null}

      {/* ☾ her little moon. */}
      {moon ? (
        <Link href="/moon" className="group block">
          <PaperCard
            className={
              moon.warm
                ? "relative overflow-hidden bg-gradient-to-br from-blush/50 to-paper transition group-hover:-translate-y-0.5"
                : "relative overflow-hidden transition group-hover:-translate-y-0.5"
            }
          >
            <Eyebrow>{moon.eyebrow}</Eyebrow>
            <p className="mt-3 font-display text-lg font-medium text-ink text-balance">{moon.title}</p>
            <p className="mt-1 text-sm text-ink-soft">{moon.sub}</p>
            <span aria-hidden className="pointer-events-none absolute -right-2 -bottom-3 text-6xl opacity-10 transition group-hover:scale-105">
              ☾
            </span>
          </PaperCard>
        </Link>
      ) : null}

      {/* ♡ stay, my love. */}
      {stayUnopened !== null ? (
        <Link href="/stay" className="group block">
          <PaperCard
            className={
              stayUnopened > 0
                ? "relative overflow-hidden bg-gradient-to-br from-[#f4c27c]/25 via-blush/40 to-paper transition group-hover:-translate-y-0.5"
                : "relative overflow-hidden transition group-hover:-translate-y-0.5"
            }
          >
            <Eyebrow>stay, my love. ♡</Eyebrow>
            <p className="mt-3 font-display text-lg font-medium text-ink text-balance">
              {stayUnopened > 0
                ? `${them} left something by your bed.`
                : "You don't have to explain anything. Just come in."}
            </p>
            <p className="mt-1 text-sm text-ink-soft">{stayUnopened > 0 ? "Open your room →" : "Your little room →"}</p>
            <span
              aria-hidden
              className="pointer-events-none absolute -right-1 -bottom-2 h-16 w-16 rounded-full bg-[radial-gradient(circle,#fff3e4_0%,#f4c27c_35%,transparent_70%)] opacity-60 transition group-hover:scale-105"
            />
          </PaperCard>
        </Link>
      ) : null}

      {/* ✒️ little words. */}
      {wordsWaiting !== null ? (
        <Link href={wordsWaiting > 0 ? "/words/to-you" : "/words"} className="group block">
          <PaperCard
            className={
              wordsWaiting > 0
                ? "relative overflow-hidden bg-gradient-to-br from-blush/50 to-paper transition group-hover:-translate-y-0.5"
                : "relative overflow-hidden transition group-hover:-translate-y-0.5"
            }
          >
            <Eyebrow>little words. ♡</Eyebrow>
            <p className="mt-3 font-display text-lg font-medium text-ink text-balance">
              {wordsWaiting > 0
                ? `${them} wrote something for you.`
                : "A little space for everything we cannot always say."}
            </p>
            <p className="mt-1 text-sm text-ink-soft">{wordsWaiting > 0 ? "Read it when it feels right →" : "Write something →"}</p>
            <span aria-hidden className="pointer-events-none absolute -right-1 -bottom-3 text-6xl opacity-10 transition group-hover:scale-105">
              ✒️
            </span>
          </PaperCard>
        </Link>
      ) : null}

      {/* ♡ the way i adore you. */}
      {adoreUnopened !== null ? (
        <Link href="/adore" className="group block">
          <PaperCard
            className={
              ctx.role === "keeper" && adoreUnopened > 0
                ? "relative overflow-hidden bg-gradient-to-br from-blush/50 to-paper transition group-hover:-translate-y-0.5"
                : "relative overflow-hidden transition group-hover:-translate-y-0.5"
            }
          >
            <Eyebrow>the way i adore you. ♡</Eyebrow>
            <p className="mt-3 font-display text-lg font-medium text-ink text-balance">
              {ctx.role === "keeper" && adoreUnopened > 0
                ? "Ada sesuatu yang menunggumu."
                : "Kalau kamu bisa melihat dirimu lewat mataku, kamu akan mengerti."}
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              {ctx.role === "keeper" ? (adoreUnopened > 0 ? `${adoreUnopened} hal kecil untuk dibuka →` : "Baca lagi →") : "Studio-mu →"}
            </p>
          </PaperCard>
        </Link>
      ) : null}

      {/* A Little Photo Booth */}
      <Link href="/photobooth" className="group block">
        <PaperCard className="relative overflow-hidden transition group-hover:-translate-y-0.5">
          <Eyebrow>📸 a little photo booth</Eyebrow>
          <p className="mt-3 font-display text-lg font-medium text-ink">
            A little place to make a little memory.
          </p>
          <p className="mt-1 text-sm text-ink-soft">Step inside →</p>
          <span
            aria-hidden
            className="pointer-events-none absolute -right-2 -bottom-3 text-6xl opacity-10 transition group-hover:scale-105"
          >
            📸
          </span>
        </PaperCard>
      </Link>

      {/* ❤️ Seberapa Kenal Kita? */}
      <Link href="/quiz" className="group block">
        <PaperCard className="relative overflow-hidden transition group-hover:-translate-y-0.5">
          <Eyebrow>❤️ seberapa kenal kita?</Eyebrow>
          <p className="mt-3 font-display text-lg font-medium text-ink">
            Katanya saling mengenal, sekarang buktikan.
          </p>
          <p className="mt-1 text-sm text-ink-soft">Main →</p>
          <span
            aria-hidden
            className="pointer-events-none absolute -right-2 -bottom-3 text-6xl opacity-10 transition group-hover:scale-105"
          >
            🧠
          </span>
        </PaperCard>
      </Link>

      {/* 🎲 Roll the Love Dice */}
      <Link href="/dice" className="group block">
        <PaperCard className="relative overflow-hidden transition group-hover:-translate-y-0.5">
          <Eyebrow>🎲 roll the love dice</Eyebrow>
          <p className="mt-3 font-display text-lg font-medium text-ink">
            A little roll, a little surprise, a little more about us.
          </p>
          <p className="mt-1 text-sm text-ink-soft">Lempar dadunya →</p>
          <span
            aria-hidden
            className="pointer-events-none absolute -right-2 -bottom-3 text-6xl opacity-10 transition group-hover:scale-105"
          >
            🎲
          </span>
        </PaperCard>
      </Link>

      {/* 🍿 Watch Together — one room, one watching, two people */}
      <Link
        href={
          liveRoom
            ? inRoom
              ? `/watch/room/${liveRoom.id}`
              : `/watch/join/${liveRoom.id}`
            : "/watch"
        }
        className="group block"
      >
        <PaperCard
          className={
            liveRoom
              ? "relative overflow-hidden bg-gradient-to-br from-blush/40 to-paper transition group-hover:-translate-y-0.5"
              : "relative overflow-hidden transition group-hover:-translate-y-0.5"
          }
        >
          {liveRoom ? (
            <>
              <Eyebrow>
                {roomWaitsForMe
                  ? `🍿 ${partner?.name ?? "Dia"} is waiting for you. ♡`
                  : "🍿 room kalian masih terbuka"}
              </Eyebrow>
              <p className="mt-3 font-display text-lg font-medium text-ink text-balance">
                🎬 {liveRoom.title}
              </p>
              {liveRoom.subtitle ? (
                <p className="mt-1 text-sm text-ink-soft">{liveRoom.subtitle}</p>
              ) : null}
              <p className="mt-3 text-sm text-accent-ink">
                {inRoom ? "Kembali ke room →" : "Join room →"}
              </p>
            </>
          ) : (
            <>
              <Eyebrow>🍿 watch together</Eyebrow>
              <p className="mt-3 font-display text-lg font-medium text-ink">
                {WATCH_INVITATION[0]}
              </p>
              <p className="mt-1 text-sm text-ink-soft">
                {WATCH_INVITATION.slice(1).join(" ")}
              </p>
              <p className="mt-3 text-sm text-accent-ink">Start watching →</p>
            </>
          )}
          <span
            aria-hidden
            className="pointer-events-none absolute -right-2 -bottom-3 text-6xl opacity-10 transition group-hover:scale-105"
          >
            🍿
          </span>
        </PaperCard>
      </Link>

      {/* 💭 Ingat ini? — one little thing from before, resurfaced */}
      {remember ? (
        <Link href={remember.href ?? "/journey"} className="group block">
          <PaperCard className="relative overflow-hidden transition group-hover:-translate-y-0.5">
            <Eyebrow>
              💭 ingat ini? · {remember.date.slice(8) === today.slice(8) ? "hari ini, " : ""}
              {daysTogether(remember.date, today) - 1} hari lalu
            </Eyebrow>
            <p className="mt-3 font-display text-lg font-medium text-ink">
              <span aria-hidden>{KIND_META[remember.kind].emoji} </span>
              {remember.label ||
                (remember.first ? KIND_META[remember.kind].firstTitle : KIND_META[remember.kind].title)}
            </p>
            <p className="mt-1 text-sm text-ink-soft">{KIND_META[remember.kind].caption}</p>
          </PaperCard>
        </Link>
      ) : null}

      {/* 🕰️ Kapsul Waktu — only when one is ready to open */}
      {capsuleReady ? (
        <Link href={`/capsule/${capsuleReady.id}`} className="group block">
          <PaperCard className="relative overflow-hidden bg-gradient-to-br from-[#f2c98a]/25 to-paper transition group-hover:-translate-y-0.5">
            <Eyebrow>🕰️ kapsul waktu</Eyebrow>
            <p className="mt-3 font-display text-xl font-medium text-ink">Harinya sudah tiba. Ada kapsul yang bisa dibuka. ♡</p>
          </PaperCard>
        </Link>
      ) : null}

      {/* ♡ Bulan kita — the monthsary, only around the day itself */}
      {celebrating && monthsary ? (
        <Link href="/monthsary" className="group block">
          <PaperCard className="relative overflow-hidden bg-gradient-to-br from-accent/25 to-paper transition group-hover:-translate-y-0.5">
            <Eyebrow>♡ {monthsary.daysSince === 0 ? "hari ini" : "baru saja"}</Eyebrow>
            <p className="mt-3 font-display text-2xl font-medium text-ink">
              {monthsLabel(monthsary.months)} kita. ♡
            </p>
            <p className="mt-1 text-sm text-ink-soft">Lihat bulan kita kemarin seperti apa →</p>
          </PaperCard>
        </Link>
      ) : null}

      {/* 🌙 Sejauh Ini, Kita — the road we've walked, growing by itself */}
      <Link href="/journey" className="group block">
        <PaperCard className="relative overflow-hidden bg-gradient-to-br from-[#2a2238]/10 to-paper transition group-hover:-translate-y-0.5">
          <Eyebrow>🌙 sejauh ini, kita</Eyebrow>
          <p className="mt-3 font-display text-lg font-medium text-ink">
            Look how far we&apos;ve come.
          </p>
          <div aria-hidden className="mt-3 flex items-center overflow-hidden text-sm">
            {journey.road.length > journeyTip.length ? (
              <span className="mr-1 font-mono text-[10px] text-ink-faint">···</span>
            ) : null}
            {journeyTip.map((e, i) => (
              <span key={i} className="flex items-center">
                <span className="h-px w-3 bg-rule" />
                <span>{e}</span>
              </span>
            ))}
            <span className="h-px w-3 bg-rule" />
            <span className="flex items-center gap-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#f2c98a]" />
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            </span>
            <span className="h-px w-10 bg-gradient-to-r from-rule to-transparent" />
          </div>
          <p className="mt-3 text-sm text-ink-soft">
            {journey.road.length === 0
              ? "Jalannya baru dimulai. ♡"
              : `${journey.road.length} jejak${journey.days > 0 ? ` · ${journey.days} hari` : ""}${
                  newThisWeek > 0 ? ` · +${newThisWeek} minggu ini` : ""
                }`}
          </p>
        </PaperCard>
      </Link>

      {/* Secondary entries */}
      <div className="flex flex-wrap gap-3">
        <Link
          href="/for-you"
          className="flex flex-1 items-center justify-between gap-3 rounded-xl border border-rule bg-paper px-4 py-3 text-sm transition hover:border-accent-ink/40"
        >
          <span className="text-ink">For You</span>
          {unopenedForYou > 0 ? (
            <span className="rounded-full bg-accent px-2 py-0.5 text-xs text-[#4a2b30]">
              {unopenedForYou} baru
            </span>
          ) : (
            <span className="text-ink-faint">♡</span>
          )}
        </Link>
        {monthsary && monthsary.months > 0 && !celebrating ? (
          <Link
            href="/monthsary"
            className="flex flex-1 items-center justify-between gap-3 rounded-xl border border-rule bg-paper px-4 py-3 text-sm transition hover:border-accent-ink/40"
          >
            <span className="text-ink">Bulan kita</span>
            <span className="text-ink-faint">{monthsLabel(monthsary.months)} ♡</span>
          </Link>
        ) : null}
        {!capsuleErr ? (
          <Link
            href="/capsule"
            className="flex flex-1 items-center justify-between gap-3 rounded-xl border border-rule bg-paper px-4 py-3 text-sm transition hover:border-accent-ink/40"
          >
            <span className="text-ink">Kapsul Waktu</span>
            <span className="text-ink-faint">🕰️</span>
          </Link>
        ) : null}
        {showReflect ? (
          <Link
            href="/reflect"
            className="flex flex-1 items-center justify-between gap-3 rounded-xl border border-rule bg-paper px-4 py-3 text-sm transition hover:border-accent-ink/40"
          >
            <span className="text-ink">Refleksi malam</span>
            <span className="text-ink-faint">🌙</span>
          </Link>
        ) : null}
      </div>

      {/* Today's memories */}
      <section className="mt-2 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <Eyebrow>today&apos;s little moments</Eyebrow>
          <Link href="/today" className="text-xs text-accent-ink hover:underline">
            + add
          </Link>
        </div>
        {memories.length > 0 ? (
          memories.map((m) => (
            <MemoryCard
              key={m.id}
              id={m.id}
              title={m.title}
              description={m.description}
              location={m.location}
              media={m.media}
              canDelete
            />
          ))
        ) : (
          <PaperCard className="border-dashed text-center">
            <p className="font-hand text-xl text-accent-ink">
              this little page is waiting for a memory
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              Whenever something happens worth keeping — it goes here.
            </p>
          </PaperCard>
        )}
      </section>

      {/* A little secret door — a faint bloom that opens the surprise (/bloom).
          Deliberately not in the nav; discoverable if you look closely. */}
      <Link
        href="/bloom"
        aria-label="Ada kejutan kecil"
        className="group mx-auto mt-4 mb-2 inline-flex flex-col items-center gap-1 text-center opacity-40 transition hover:opacity-100 focus-visible:opacity-100"
      >
        <span className="text-2xl transition group-hover:scale-110">🌷</span>
        <span className="font-hand text-sm text-accent-ink opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
          ada kejutan…
        </span>
      </Link>
    </div>
  );
}
