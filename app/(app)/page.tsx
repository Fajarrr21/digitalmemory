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
import { countUnseenGlimpses } from "@/lib/glimpse/queries";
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
import { homeWrapped, openableYears } from "@/lib/wrapped/logic";
import { wrappedToday } from "@/lib/wrapped/queries";
import { PaperCard } from "@/components/ui/paper-card";
import { Eyebrow } from "@/components/ui/eyebrow";
import { Scribble } from "@/components/ui/scribble";
import { MemoryCard } from "@/components/memory/memory-card";
import { encouragementFor } from "./today/rating-config";
import { getTodayTakeover } from "@/lib/takeover/queries";
import { showClosing } from "@/lib/takeover/logic";
import { TakeoverHomeCard } from "@/components/takeover/pieces";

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

  // Sekilas: photos from them I haven't seen (null = migration 0033 not run).
  const glimpsesUnseen = await countUnseenGlimpses(ctx.userId);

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

  // our year in moments: teaser in December, a big card while live / just final.
  const wrapped = /^\d{4}-\d{2}-\d{2}$/.test(STARTED_ON) ? homeWrapped(wrappedToday(), STARTED_ON) : null;
  const wrappedArchive = /^\d{4}-\d{2}-\d{2}$/.test(STARTED_ON) && openableYears(STARTED_ON, wrappedToday()).length > 0;

  const isEvening = ["evening", "night"].includes(daypart(localHour(ctx.profile.timezone)));
  const unopenedForYou =
    ctx.role === "keeper" ? forYou.filter((m) => m.opened_at === null).length : 0;
  const showReflect = isEvening;

  // Hari Ini Punya Kamu: her day gets the very top of Home.
  const takeover = await getTodayTakeover(ctx);

  // Desk vs shelf: what's alive today gets a full card, the rest sits on the shelf.
  const holdAlive = hold.ready && (hold.waitingForMe > 0 || !!hold.mine);
  const meanwhileAlive = !!partner && (!!partnerAway?.active || isJustBack(partnerAway));
  const adoreWaiting = ctx.role === "keeper" && !!adoreUnopened;

  // Copy for the letter card, tuned to who's looking and whether it's been read.
  let letterEyebrow = "a letter is waiting";
  let letterTitle = "You have a letter today.";
  let letterSub = "Open it when you're ready. ♡";
  let letterWaiting = true;
  if (resolved) {
    if (!resolved.isRecipient) {
      letterEyebrow = "for her";
      letterTitle = "Today's letter is ready.";
      letterSub = "She'll find it waiting when she opens her day.";
    } else if (resolved.letter.status === "opened") {
      letterEyebrow = "today's letter";
      letterTitle = "You've read today's letter.";
      letterSub = "Want to read it once more? ♡";
      letterWaiting = false;
    }
  }

  return (
    <div className="rise flex flex-col gap-6">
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

      {takeover ? (
        <TakeoverHomeCard
          greeting={takeover.takeover.greeting}
          closing={showClosing(takeover.hour, takeover.takeover.closing) ? takeover.takeover.closing : null}
          name={takeover.keeper.name}
          avatarUrl={
            (ctx.role === "keeper" ? ctx.profile.avatar_path : partnerProfile?.avatar_path)
              ? (signedAvatars[(ctx.role === "keeper" ? ctx.profile.avatar_path : partnerProfile?.avatar_path)!] ?? null)
              : null
          }
        />
      ) : null}

      <p className="font-mono text-sm text-ink-faint">{formatDateLabel(today)}</p>

      {/* Daily Letter — the first thing she should reach for */}
      <Link href="/letter" className="group block rounded-2xl">
        <PaperCard
          lift
          className="relative overflow-hidden bg-gradient-to-br from-blush/50 to-paper p-7"
        >
          <Eyebrow>{letterEyebrow}</Eyebrow>
          <p className="mt-3 font-display text-2xl font-medium text-ink text-balance">
            {letterWaiting ? <Scribble>{letterTitle}</Scribble> : letterTitle}
          </p>
          <p className="mt-1 text-ink-soft">{letterSub}</p>
          <span
            aria-hidden
            className="pointer-events-none absolute -right-3 -bottom-3 text-7xl opacity-15"
          >
            <span className={letterWaiting ? "float inline-block" : "wiggle"}>💌</span>
          </span>
        </PaperCard>
      </Link>

      {/* Today's feeling + memory */}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/today" className="group block rounded-2xl">
          <PaperCard className="h-full p-5">
            <Eyebrow>how was your day?</Eyebrow>
            {rating ? (
              <>
                <p className="mt-2 font-display text-lg font-medium text-ink">
                  Today · <span className="text-accent-ink">{rating.score}</span>/10
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                  {encouragementFor(rating.score, today)}
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 font-display text-lg font-medium text-ink">Rate today</p>
                <p className="mt-1 text-sm text-ink-soft">A number, and the why behind it.</p>
              </>
            )}
          </PaperCard>
        </Link>

        <Link href="/today" className="group block rounded-2xl">
          <PaperCard className="h-full p-5">
            <Eyebrow>keep something</Eyebrow>
            <p className="mt-2 font-display text-lg font-medium text-ink">Add a memory</p>
            <p className="mt-1 text-sm text-ink-soft">A photo, a video, a little story.</p>
          </PaperCard>
        </Link>
      </div>

      {/* Waiting — only what's actually alive today gets a full card */}
      {capsuleReady ? (
        <NoteCard
          href={`/capsule/${capsuleReady.id}`}
          eyebrow="🕰️ kapsul waktu"
          title="Harinya sudah tiba. Ada kapsul yang bisa dibuka. ♡"
          warm
        />
      ) : null}

      {wrapped && wrapped.kind !== "teaser" ? (
        <NoteCard
          href={`/wrapped/${wrapped.year}`}
          eyebrow={wrapped.kind === "live" ? "♡ our year in moments" : "♡ edisi final"}
          title={`Tahun ${wrapped.year} kita sudah bisa dibuka. ♡`}
          sub={wrapped.kind === "live" ? "Angkanya masih bergerak sampai 31 Desember →" : "Disimpan apa adanya →"}
          warm
        />
      ) : null}

      {celebrating && monthsary ? (
        <NoteCard
          href="/monthsary"
          eyebrow={`♡ ${monthsary.daysSince === 0 ? "hari ini" : "baru saja"}`}
          title={`${monthsLabel(monthsary.months)} kita. ♡`}
          sub="Lihat bulan kita kemarin seperti apa →"
          warm
        />
      ) : null}

      {holdAlive ? (
        <NoteCard href={holdHref} eyebrow={holdEyebrow} title={holdTitle} sub={holdSub} warm={hold.waitingForMe > 0} />
      ) : null}

      {moon?.warm ? <NoteCard href="/moon" eyebrow={moon.eyebrow} title={moon.title} sub={moon.sub} warm /> : null}

      {glimpsesUnseen ? (
        <NoteCard
          href="/glimpse"
          eyebrow="📷 sekilas"
          title={`${them} mengirim sekilas harinya.`}
          sub="Lihat →"
          warm
        />
      ) : null}

      {stayUnopened ? (
        <NoteCard
          href="/stay"
          eyebrow="stay, my love. ♡"
          title={`${them} left something by your bed.`}
          sub="Open your room →"
          warm
        />
      ) : null}

      {wordsWaiting ? (
        <NoteCard
          href="/words/to-you"
          eyebrow="little words. ♡"
          title={`${them} wrote something for you.`}
          sub="Read it when it feels right →"
          warm
        />
      ) : null}

      {adoreWaiting ? (
        <NoteCard
          href="/adore"
          eyebrow="the way i adore you. ♡"
          title="Ada sesuatu yang menunggumu."
          sub={`${adoreUnopened} hal kecil untuk dibuka →`}
          warm
        />
      ) : null}

      {liveRoom ? (
        <NoteCard
          href={inRoom ? `/watch/room/${liveRoom.id}` : `/watch/join/${liveRoom.id}`}
          eyebrow={
            roomWaitsForMe
              ? `🍿 ${partner?.name ?? "Dia"} is waiting for you. ♡`
              : "🍿 room kalian masih terbuka"
          }
          title={`🎬 ${liveRoom.title}`}
          sub={`${liveRoom.subtitle ? `${liveRoom.subtitle} · ` : ""}${inRoom ? "Kembali ke room →" : "Join room →"}`}
          warm
        />
      ) : null}

      {meanwhileAlive ? (
        <NoteCard href="/meanwhile" eyebrow={meanwhileEyebrow} title={meanwhileTitle} sub={meanwhileSub} />
      ) : null}

      {coming.length > 0 ? (
        <Link href="/tasks" className="group block rounded-2xl">
          <PaperCard className="p-5">
            <Eyebrow>📝 little things</Eyebrow>
            <p className="mt-2 font-display text-lg font-medium text-ink">
              {coming.length === 1 ? "One thing coming up" : `${coming.length} things coming up`}
            </p>
            <ul className="mt-2 flex flex-col gap-1 text-sm text-ink-soft">
              {coming.slice(0, 3).map((t) => (
                <li key={t.id} className="flex items-baseline gap-2">
                  <span className="truncate">
                    • {t.emoji ?? "📝"} {t.title}
                  </span>
                  <span className="flex-none font-mono text-xs text-ink-faint">
                    {dueLabel(t.dueDate, today)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-accent-ink">See what&apos;s coming →</p>
          </PaperCard>
        </Link>
      ) : null}

      {/* 💭 Ingat ini? — one little thing from before, resurfaced */}
      {remember ? (
        <NoteCard
          href={remember.href ?? "/journey"}
          eyebrow={`💭 ingat ini? · ${remember.date.slice(8) === today.slice(8) ? "hari ini, " : ""}${
            daysTogether(remember.date, today) - 1
          } hari lalu`}
          title={`${KIND_META[remember.kind].emoji} ${
            remember.label ||
            (remember.first ? KIND_META[remember.kind].firstTitle : KIND_META[remember.kind].title)
          }`}
          sub={KIND_META[remember.kind].caption}
        />
      ) : null}

      {/* The shelf — every other little corner, quiet until it's needed */}
      <section aria-labelledby="shelf" className="mt-2 flex flex-col gap-3">
        <h2 id="shelf" className="font-hand text-2xl text-accent-ink">
          sudut-sudut kecil kita
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {coming.length === 0 ? (
            <Tile href="/tasks?new=1" icon="📝" label="Little things" sub="Nothing waiting for you. ♡" />
          ) : null}
          {!meanwhileAlive ? <Tile href="/meanwhile" icon="🌙" label="Meanwhile…" sub={meanwhileTitle} /> : null}
          {hold.ready && !holdAlive ? <Tile href={holdHref} icon="🫧" label="Hold" sub={holdSub} /> : null}
          {moon && !moon.warm ? <Tile href="/moon" icon="☾" label="her little moon." sub={moon.title} /> : null}
          {glimpsesUnseen === 0 ? <Tile href="/glimpse" icon="📷" label="Sekilas" sub="Kirim sekilas →" /> : null}
          {stayUnopened === 0 ? (
            <Tile href="/stay" icon="🛏️" label="stay, my love." sub="Your little room →" />
          ) : null}
          {wordsWaiting === 0 ? <Tile href="/words" icon="✒️" label="little words." sub="Write something →" /> : null}
          {adoreUnopened !== null && !adoreWaiting ? (
            <Tile
              href="/adore"
              icon="♡"
              label="the way i adore you."
              sub={ctx.role === "keeper" ? "Baca lagi →" : "Studio-mu →"}
            />
          ) : null}
          {!liveRoom ? <Tile href="/watch" icon="🍿" label="Watch together" sub={WATCH_INVITATION[0]} /> : null}
          <Tile href="/photobooth" icon="📸" label="Photo booth" sub="Step inside →" />
          <Tile href="/quiz" icon="🧠" label="Seberapa kenal kita?" sub="Main →" />
          <Tile href="/dice" icon="🎲" label="Love dice" sub="Lempar dadunya →" />
          <Tile
            href="/for-you"
            icon="💌"
            label="For You"
            sub={unopenedForYou > 0 ? `${unopenedForYou} baru` : undefined}
            badge={unopenedForYou > 0}
          />
          {monthsary && monthsary.months > 0 && !celebrating ? (
            <Tile href="/monthsary" icon="🗓️" label="Bulan kita" sub={`${monthsLabel(monthsary.months)} ♡`} />
          ) : null}
          {wrapped?.kind === "teaser" ? (
            <Tile href="/wrapped" icon="🎁" label="our year in moments." sub={`${wrapped.daysUntil} hari lagi ♡`} />
          ) : !wrapped && wrappedArchive ? (
            <Tile href="/wrapped" icon="🎁" label="Our years together" />
          ) : null}
          {!capsuleErr ? <Tile href="/capsule" icon="🕰️" label="Kapsul Waktu" /> : null}
          {showReflect ? <Tile href="/reflect" icon="🌙" label="Refleksi malam" /> : null}
        </div>

        {/* 🌙 Sejauh Ini, Kita — the road we've walked, growing by itself */}
        <Link
          href="/journey"
          className="spot flex flex-col gap-2 rounded-2xl border border-rule bg-paper p-5 hover:bg-paper-2"
        >
          <span className="font-display text-lg font-medium text-ink">Look how far we&apos;ve come.</span>
          <span aria-hidden className="flex items-center overflow-hidden text-sm">
            {journey.road.length > journeyTip.length ? (
              <span className="mr-1 font-mono text-xs text-ink-faint">···</span>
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
          </span>
          <span className="text-sm text-ink-soft">
            {journey.road.length === 0
              ? "Jalannya baru dimulai. ♡"
              : `${journey.road.length} jejak${journey.days > 0 ? ` · ${journey.days} hari` : ""}${
                  newThisWeek > 0 ? ` · +${newThisWeek} minggu ini` : ""
                }`}
          </span>
        </Link>
      </section>

      {/* Today's memories */}
      <section className="mt-2 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <Eyebrow>today&apos;s little moments</Eyebrow>
          <Link href="/today" className="-my-3 inline-flex min-h-11 items-center px-2 text-sm text-accent-ink hover:underline">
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

/** Something alive today: a full note on the desk. */
function NoteCard({
  href,
  eyebrow,
  title,
  sub,
  warm = false,
}: {
  href: string;
  eyebrow: string;
  title: string;
  sub?: string;
  warm?: boolean;
}) {
  return (
    <Link href={href} className="group block rounded-2xl">
      <PaperCard
        className={`p-5 ${warm ? "bg-gradient-to-br from-blush/50 to-paper" : ""}`}
      >
        <Eyebrow>{eyebrow}</Eyebrow>
        <p className="mt-2 font-display text-lg font-medium text-ink text-balance">{title}</p>
        {sub ? <p className="mt-1 text-sm text-ink-soft">{sub}</p> : null}
      </PaperCard>
    </Link>
  );
}

/** A quiet corner on the shelf. */
function Tile({
  href,
  icon,
  label,
  sub,
  badge = false,
}: {
  href: string;
  icon: string;
  label: string;
  sub?: string;
  badge?: boolean;
}) {
  return (
    <Link
      href={href}
      className="spot relative flex min-h-24 flex-col gap-1 rounded-2xl border border-rule bg-paper p-4 hover:bg-paper-2"
    >
      <span aria-hidden className="wiggle self-start text-xl leading-none">
        {icon}
      </span>
      <span className="mt-1 font-display text-[15px] leading-snug font-medium text-ink">{label}</span>
      {sub ? <span className="line-clamp-2 text-xs leading-snug text-ink-soft">{sub}</span> : null}
      {badge ? <span aria-hidden className="absolute top-3 right-3 h-2 w-2 rounded-full bg-accent" /> : null}
    </Link>
  );
}
