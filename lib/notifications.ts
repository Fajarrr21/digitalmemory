import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getFlameData } from "@/lib/flame";
import { getDueNudges } from "@/lib/tasks/queries";
import { dueLabel } from "@/lib/tasks/logic";
import { localDateISO } from "@/lib/date";
import { effectiveStatus } from "@/lib/hold/logic";
import { countHoldWaiting } from "@/lib/hold/queries";
import { countStayUnopened } from "@/lib/stay/queries";
import { getMoonNotices } from "@/lib/moon/queries";
import { countWordsWaiting } from "@/lib/words/queries";
import { getAdoreNotices } from "@/lib/adore/queries";
import { countUnseenGlimpses } from "@/lib/glimpse/queries";

/**
 * The 🔔 reminder center — everything that's quietly waiting for you, in one
 * place, so a nudge never gets lost between pages. Read-only and derived: it
 * counts what's already true elsewhere (task reminders, sealed letters, the
 * flame) rather than keeping a notification table of its own.
 */

export type NoticeKind = "task" | "letter" | "flame" | "done" | "hold" | "stay" | "moon" | "words" | "adore" | "glimpse";

export type Notice = {
  id: string;
  kind: NoticeKind;
  emoji: string;
  /** Short label — "Reminder", "Letter", "Our Little Flame". */
  label: string;
  title: string;
  detail: string | null;
  href: string;
  /** Dismissable task nudges carry their reminder id. */
  reminderId?: string;
  /** Dismissable her-little-moon reminders carry theirs. */
  moonReminderId?: string;
  at: string;
};

export type NotificationFeed = {
  /** What's waiting right now — the badge counts these. */
  now: Notice[];
  /** Quietly good news from the last few days. */
  earlier: Notice[];
};

export async function getNotifications(
  spaceId: string,
  userId: string,
  partnerId: string | null,
  timezone: string,
  role: "keeper" | "author" = "keeper",
): Promise<NotificationFeed> {
  const supabase = await createClient();
  const today = localDateISO(timezone);
  const memberIds = [userId, ...(partnerId ? [partnerId] : [])];

  const [nudges, { data: sealed }, flame, { data: doneRows }, { data: holds }, stayUnopened, moonNotices, wordsWaiting, adoreNotices, glimpsesWaiting] = await Promise.all([
    getDueNudges(spaceId, memberIds),
    supabase
      .from("direct_letters")
      .select("id, title, created_at")
      .eq("recipient_id", userId)
      .eq("status", "sealed")
      .order("created_at", { ascending: false })
      .limit(5),
    getFlameData(spaceId, userId, partnerId, timezone),
    supabase
      .from("task_completions")
      .select("task_id, user_id, completed_at, tasks!inner(title, emoji, space_id)")
      .eq("tasks.space_id", spaceId)
      .order("completed_at", { ascending: false })
      .limit(6),
    // Hold: only THAT a little space is waiting — never what it's about.
    supabase
      .from("hold_sessions")
      .select("id, status, expires_at, created_at, updated_at")
      .eq("recipient_id", userId)
      .in("status", ["pending", "opened", "continued"]),
    // stay, my love.: one quiet line, however many little things are waiting.
    countStayUnopened(userId),
    // her little moon.: her own reminders; for him only what she sent/allowed.
    getMoonNotices(spaceId, userId, timezone, role),
    // little words.: given to me, unlocked, not yet opened.
    countWordsWaiting(userId),
    // the way i adore you.: his little notifications + "something is waiting".
    getAdoreNotices(spaceId, role),
    countUnseenGlimpses(userId),
  ]);

  const now: Notice[] = [];
  if (glimpsesWaiting) {
    now.push({
      id: "glimpse-waiting",
      kind: "glimpse",
      emoji: "📷",
      label: "Sekilas",
      title: glimpsesWaiting === 1 ? "Ada foto sekilas untukmu." : `Ada ${glimpsesWaiting} foto sekilas untukmu.`,
      detail: null,
      href: "/glimpse",
      at: new Date().toISOString(),
    });
  }
  for (const a of adoreNotices) {
    now.push({ ...a, kind: "adore", emoji: "♡", label: "the way i adore you." });
  }

  for (const nudge of nudges) {
    // A nudge is only yours if the thing is (a shared one is both of yours).
    const mine = nudge.task.assignedTo === null || nudge.task.assignedTo === userId;
    if (!mine) continue;
    if (nudge.task.completedBy.includes(userId)) continue;
    now.push({
      id: `task-${nudge.reminderId}`,
      kind: "task",
      emoji: nudge.task.emoji ?? "📝",
      label: "Reminder",
      title: nudge.task.title,
      detail: `${dueLabel(nudge.task.dueDate, today)}${
        nudge.task.dueTime ? ` · ${nudge.task.dueTime}` : ""
      }`,
      href: `/tasks/${nudge.task.id}`,
      reminderId: nudge.reminderId,
      at: nudge.remindAt,
    });
  }

  for (const letter of sealed ?? []) {
    now.push({
      id: `letter-${letter.id}`,
      kind: "letter",
      emoji: "💌",
      label: "Letter",
      title: letter.title ?? "Ada surat untukmu.",
      detail: "Belum dibuka.",
      href: "/letter",
      at: letter.created_at,
    });
  }

  for (const hold of holds ?? []) {
    if (effectiveStatus(hold) === "expired") continue;
    now.push({
      id: `hold-${hold.id}`,
      kind: "hold",
      emoji: "🫧",
      label: "Hold",
      title: "Ada ruang kecil yang menunggumu.",
      detail: "Datang kalau kamu sempat. ♡",
      href: `/hold/${hold.id}`,
      at: hold.status === "continued" ? hold.updated_at : hold.created_at,
    });
  }

  if (stayUnopened) {
    now.push({
      id: "stay-gifts",
      kind: "stay",
      emoji: "♡",
      label: "stay, my love.",
      title: "Ada sesuatu di samping kasurmu.",
      detail: "Buka kalau kamu sempat.",
      href: "/stay",
      at: new Date().toISOString(),
    });
  }

  if (wordsWaiting) {
    now.push({
      id: "words-waiting",
      kind: "words",
      emoji: "✒️",
      label: "little words.",
      title: wordsWaiting === 1 ? "Ada sebuah tulisan untukmu." : `Ada ${wordsWaiting} tulisan untukmu.`,
      detail: "Buka saat rasanya tepat. ♡",
      href: "/words/to-you",
      at: new Date().toISOString(),
    });
  }

  for (const m of moonNotices) {
    now.push({
      id: m.id,
      kind: "moon",
      emoji: "☾",
      label: "her little moon.",
      title: m.title,
      detail: m.detail,
      href: m.href,
      moonReminderId: m.reminderId,
      at: m.at,
    });
  }

  if (flame.state.status === "waiting") {
    now.push({
      id: "flame-waiting",
      kind: "flame",
      emoji: "🕯️",
      label: "Our Little Flame",
      title: "Today's flame is waiting for one more.",
      detail: `Day ${flame.state.streak}`,
      href: "/flame",
      at: `${today}T00:00:00.000Z`,
    });
  }

  const earlier: Notice[] = ((doneRows ?? []) as unknown as {
    task_id: string;
    user_id: string;
    completed_at: string;
    tasks: { title: string; emoji: string | null };
  }[]).map((row) => ({
    id: `done-${row.task_id}-${row.user_id}`,
    kind: "done" as const,
    emoji: "✓",
    label: "Task completed",
    title: row.tasks.title,
    detail: row.user_id === userId ? "Kamu menyelesaikannya. ♡" : "Dia menyelesaikannya. ♡",
    href: `/tasks/${row.task_id}`,
    at: row.completed_at,
  }));

  now.sort((a, b) => (a.at < b.at ? 1 : -1));
  return { now, earlier };
}

/**
 * Just the badge number. The app shell renders on every page view, so this
 * stays deliberately cheap — two small queries, and no flame math (the flame
 * has its own card on Home).
 */
export async function countWaiting(
  spaceId: string,
  userId: string,
  partnerId: string | null,
  timezone: string | null = null,
  role: "keeper" | "author" = "keeper",
): Promise<number> {
  try {
    const supabase = await createClient();
    const memberIds = [userId, ...(partnerId ? [partnerId] : [])];
    const [nudges, { count: sealed }, holds, stayUnopened, moon, words, adore, glimpses] = await Promise.all([
      getDueNudges(spaceId, memberIds),
      supabase
        .from("direct_letters")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", userId)
        .eq("status", "sealed"),
      countHoldWaiting(userId),
      countStayUnopened(userId),
      getMoonNotices(spaceId, userId, timezone, role),
      countWordsWaiting(userId),
      getAdoreNotices(spaceId, role),
      countUnseenGlimpses(userId),
    ]);
    const mine = nudges.filter(
      (n) =>
        (n.task.assignedTo === null || n.task.assignedTo === userId) &&
        !n.task.completedBy.includes(userId),
    );
    return mine.length + (sealed ?? 0) + holds + (stayUnopened ? 1 : 0) + moon.length + (words ? 1 : 0) + adore.length + (glimpses ? 1 : 0);
  } catch {
    return 0;
  }
}
