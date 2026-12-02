import { FEEDBACK, POINTS, PUNISHMENTS, QUESTIONS, QUIZ_SIZE, TITLES, type QuizTone } from "./config";

/** One sheet row: the real answer + three decoys. */
export type SheetItem = { a: string; d: string[] };

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** Why a sheet can't be locked yet (null = ready). */
export function sheetProblem(items: SheetItem[]): string | null {
  if (items.length !== QUIZ_SIZE) return "Isian belum lengkap.";
  for (let i = 0; i < QUIZ_SIZE; i++) {
    const { a, d } = items[i];
    const no = `Pertanyaan ${i + 1}`;
    if (!a?.trim()) return `${no} belum dijawab.`;
    if (d?.length !== 3 || d.some((x) => !x?.trim())) return `${no} butuh 3 pilihan pengecoh.`;
    const all = [a, ...d].map(norm);
    if (new Set(all).size !== 4) return `${no}: jawaban & pengecoh harus berbeda semua.`;
  }
  return null;
}

/** A random permutation of [0,1,2,3] (0 = the real answer). */
export function randomOrder(rand: () => number = Math.random): number[] {
  const p = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  return p;
}

/** The four options as the guesser sees them, + which one is right. */
export function optionsFor(item: SheetItem, order: number[]) {
  return { options: order.map((k) => (k === 0 ? item.a : item.d[k - 1])), correctIdx: order.indexOf(0) };
}

export function titleFor(pct: number): string {
  return (TITLES.find((t) => pct >= t.min) ?? TITLES[TITLES.length - 1]).title;
}

/** Stable pick so both screens / a reload show the same line. */
export function feedbackFor(tone: QuizTone, correct: boolean, seed: string) {
  const pool = FEEDBACK[tone][correct ? "right" : "wrong"];
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return pool[h % pool.length];
}

export type Guess = { idx: number; correct: boolean };

export function scoreOf(guesses: Guess[]) {
  const right = guesses.filter((g) => g.correct).length;
  const pct = Math.round((right / QUIZ_SIZE) * 100);
  let streak = 0;
  let best = 0;
  for (const g of [...guesses].sort((x, y) => x.idx - y.idx)) {
    streak = g.correct ? streak + 1 : 0;
    best = Math.max(best, streak);
  }
  const byCat = new Map<string, { right: number; total: number }>();
  for (const g of guesses) {
    const cat = QUESTIONS[g.idx].cat;
    const c = byCat.get(cat) ?? { right: 0, total: 0 };
    c.total++;
    if (g.correct) c.right++;
    byCat.set(cat, c);
  }
  const cats = [...byCat.entries()].map(([cat, c]) => ({ cat, rate: c.right / c.total }));
  const bestCat = cats.length ? cats.reduce((a, b) => (b.rate > a.rate ? b : a)).cat : null;
  const worstCat = cats.length ? cats.reduce((a, b) => (b.rate < a.rate ? b : a)).cat : null;
  return { right, wrong: guesses.length - right, points: right * POINTS, pct, title: titleFor(pct), streak: best, bestCat, worstCat };
}

/** "me" | "partner" | "tie" — same 25 questions each, so counts compare directly. */
export function winnerOf(myRight: number, partnerRight: number): "me" | "partner" | "tie" {
  return myRight === partnerRight ? "tie" : myRight > partnerRight ? "me" : "partner";
}

/** One suggestion per kind (sweet · funny · savage), avoiding the ones just shown. */
export function drawPunishments(exclude: string[] = [], rand: () => number = Math.random): string[] {
  return Object.values(PUNISHMENTS).map((pool) => {
    const fresh = pool.filter((p) => !exclude.includes(p));
    const from = fresh.length ? fresh : pool;
    return from[Math.floor(rand() * from.length)];
  });
}

/** One finished game from one player's side: how many they got right of 25. */
export type PlayedGame = { mine: number; theirs: number };

export type Badge = { emoji: string; title: string; hint: string; earned: boolean };

/**
 * Little badges, derived on read from finished games (oldest first) — never
 * stored, so they can't drift. Earned ones first; locked ones stay visible as
 * something to play for.
 */
export function badgesFor(games: PlayedGame[]): Badge[] {
  const best = Math.max(0, ...games.map((g) => g.mine));
  const wins = games.filter((g) => g.mine > g.theirs).length;
  const ties = games.filter((g) => g.mine === g.theirs).length;
  let run = 0;
  let bestRun = 0;
  for (const g of games) {
    run = g.mine > g.theirs ? run + 1 : 0;
    bestRun = Math.max(bestRun, run);
  }
  const improved = games.some((g, i) => i > 0 && g.mine - games[i - 1].mine >= 5);
  const list: Badge[] = [
    { emoji: "🌱", title: "Langkah Pertama", hint: "Selesaikan satu permainan", earned: games.length >= 1 },
    { emoji: "🔁", title: "Ketagihan", hint: "Main 5 kali", earned: games.length >= 5 },
    { emoji: "🔮", title: "Pembaca Pikiran", hint: "Tebak benar 80% atau lebih", earned: best >= 20 },
    { emoji: "💯", title: "Kenal Luar Dalam", hint: "Tebak semua 25 dengan benar", earned: best >= QUIZ_SIZE },
    { emoji: "🏆", title: "Juara Bertahan", hint: "Menang 3 kali berturut-turut", earned: bestRun >= 3 },
    { emoji: "🤝", title: "Sehati", hint: "Seri dalam satu permainan", earned: ties >= 1 },
    { emoji: "📈", title: "Makin Kenal", hint: "Naik 5 tebakan benar dari permainan sebelumnya", earned: improved },
    { emoji: "👑", title: "Sang Pengamat", hint: "Menang 10 kali", earned: wins >= 10 },
  ];
  return [...list.filter((b) => b.earned), ...list.filter((b) => !b.earned)];
}
