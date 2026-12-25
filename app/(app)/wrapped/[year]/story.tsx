"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Footprint } from "@/lib/journey/logic";
import type { WrappedData, Highlight } from "@/lib/wrapped/queries";
import { MONTH_KEYS, PAGES, PERSON_KEYS, STAT_KEYS, resumePage, type PageKey } from "@/lib/wrapped/logic";
import type { WrappedReaction } from "@/lib/supabase/database.types";
import { KIND_META } from "../../journey/journey-config";
import { addHighlight, react, removeHighlight, saveProgress, saveResponse } from "../actions";
import { MONTH_NAMES, NEXT, REACTIONS, REFLECT, STAT_LABELS, TITLE, coverFor } from "../wrapped-config";
import { ExportDialog } from "./export-dialog";

const INK = "text-[#f4ead9]";
const SOFT = "text-[#cdbfae]";
const FAINT = "text-[#a89a8b]";
const ACCENT = "text-[#eda9b2]";
const CARD = "rounded-2xl border border-[#f4ead9]/10 bg-[#f4ead9]/[0.05]";
const BTN =
  "rounded-full border border-[#f4ead9]/20 bg-[#f4ead9]/[0.06] px-5 py-2.5 text-sm text-[#f4ead9] transition hover:border-[#eda9b2]/50 hover:text-[#eda9b2] disabled:opacity-40";
const FIELD =
  "w-full rounded-xl border border-[#f4ead9]/15 bg-black/20 px-3 py-2 text-[15px] text-[#f4ead9] placeholder:text-[#a89a8b] focus:border-[#eda9b2]/60 focus:outline-none";

const REACT_PAGES: PageKey[] = ["numbers", "moments", "months", "details", "words", "firsts", "people", "chapter"];

const dateLabel = (iso: string) => {
  const [, m, d] = iso.split("-");
  return `${+d} ${MONTH_NAMES[+m - 1]}`;
};
const monthLabel = (ym: string) => `${MONTH_NAMES[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
const kindEmoji = (f: Footprint) => KIND_META[f.kind]?.emoji ?? "•";
const footLabel = (f: Footprint) => f.label || (f.first ? KIND_META[f.kind].firstTitle : KIND_META[f.kind].title);

export function WrappedStory({ data, firstYear }: { data: WrappedData; firstYear: number }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [page, setPage] = useState(0);
  const [started, setStarted] = useState(false);
  const [exporting, setExporting] = useState(false);
  const resumeAt = resumePage(data.view.lastPage, data.view.completed);
  const cover = coverFor(data.year, firstYear);
  const last = PAGES.length - 1;

  const go = useCallback(
    (to: number) => {
      const p = Math.min(Math.max(to, 0), last);
      setPage(p);
      setStarted(true);
      void saveProgress(data.year, p, p === last);
    },
    [data.year, last],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [role=dialog]")) return;
      if (e.key === "ArrowRight") go(page + 1);
      if (e.key === "ArrowLeft") go(page - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, page]);

  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    if ((e.target as HTMLElement).closest("input, textarea, button, a, [role=dialog]")) return;
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current;
    touch.current = null;
    if (!s) return;
    const dx = e.changedTouches[0].clientX - s.x;
    const dy = e.changedTouches[0].clientY - s.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(page + (dx < 0 ? 1 : -1));
  };

  const key = PAGES[page];
  const refresh = () => router.refresh();

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col overflow-hidden ${INK}`}
      style={{ background: `linear-gradient(180deg, ${cover.sky[0]}, ${cover.sky[1]} 60%, ${cover.sky[2]})` }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[45vh]"
        style={{ background: `radial-gradient(ellipse at 50% 0%, ${cover.glow}33, transparent 70%)` }}
      />

      {/* progress */}
      <div className="relative z-10 flex items-center gap-3 px-4 pt-[max(env(safe-area-inset-top),12px)]">
        <div className="flex flex-1 gap-1" aria-label={`Halaman ${page + 1} dari ${PAGES.length}`}>
          {PAGES.map((p, i) => (
            <button
              key={p}
              type="button"
              aria-label={`Ke halaman ${i + 1}`}
              onClick={() => go(i)}
              className="h-3 flex-1 py-1"
            >
              <span className={`block h-1 rounded-full ${i <= page ? "bg-[#f4ead9]/90" : "bg-[#f4ead9]/20"}`} />
            </button>
          ))}
        </div>
        <Link href="/wrapped" aria-label="Tutup" className={`grid size-9 place-items-center rounded-full ${SOFT} hover:bg-white/10`}>
          ✕
        </Link>
      </div>

      <div className="relative z-10 flex-1 overflow-y-auto overscroll-contain">
        <AnimatePresence mode="wait">
          <motion.section
            key={key}
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -10 }}
            transition={{ duration: reduce ? 0 : 0.45, ease: "easeOut" }}
            className="mx-auto flex min-h-full w-full max-w-xl flex-col justify-center px-6 py-10"
          >
            {key === "cover" && (
              <Cover data={data} line={cover.line} resumeAt={started ? 0 : resumeAt} onStart={(p) => go(p)} />
            )}
            {key === "numbers" && <Numbers data={data} />}
            {key === "moments" && <Moments data={data} onChange={refresh} />}
            {key === "months" && <Months data={data} />}
            {key === "details" && <Details data={data} />}
            {key === "words" && <Words data={data} onChange={refresh} />}
            {key === "firsts" && <Firsts data={data} onChange={refresh} />}
            {key === "people" && <People data={data} />}
            {key === "chapter" && <Chapter data={data} onChange={refresh} />}
            {key === "reflect" && (
              <Questions data={data} title="Yang tahun ini ajarkan ke kita" questions={REFLECT} onChange={refresh} />
            )}
            {key === "next" && <NextChapter data={data} onChange={refresh} />}
            {key === "final" && <Final data={data} onReplay={() => go(0)} onSave={() => setExporting(true)} />}
            {REACT_PAGES.includes(key) && <Reactions data={data} page={key} onChange={refresh} />}
          </motion.section>
        </AnimatePresence>
      </div>

      {page > 0 && (
        <div className="relative z-10 flex items-center justify-between px-4 pb-[max(env(safe-area-inset-bottom),14px)] pt-2">
          <button type="button" onClick={() => go(page - 1)} className={BTN} aria-label="Halaman sebelumnya">
            ‹ balik
          </button>
          <span className={`font-mono text-[11px] ${FAINT}`}>
            {page + 1} / {PAGES.length}
          </span>
          <button
            type="button"
            onClick={() => go(page + 1)}
            disabled={page === last}
            className={BTN}
            aria-label="Halaman berikutnya"
          >
            lanjut ›
          </button>
        </div>
      )}

      {exporting && <ExportDialog data={data} onClose={() => setExporting(false)} />}
    </div>
  );
}

// ------------------------------------------------------------------ pages --

function H({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <header className="mb-6">
      <p className={`font-hand text-xl ${ACCENT}`}>{eyebrow}</p>
      <h2 className="mt-1 font-display text-3xl font-medium leading-tight text-balance">{title}</h2>
      {sub && <p className={`mt-2 ${SOFT}`}>{sub}</p>}
    </header>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className={`${CARD} px-4 py-5 text-center ${SOFT}`}>{children}</p>;
}

function Cover({
  data,
  line,
  resumeAt,
  onStart,
}: {
  data: WrappedData;
  line: string;
  resumeAt: number;
  onStart: (page: number) => void;
}) {
  const names = [data.me.name, data.partner?.name].filter(Boolean).join(" × ");
  return (
    <div className="text-center">
      <p className={`font-mono text-xs tracking-[0.25em] ${FAINT}`}>
        {data.phase === "live" ? "EDISI LIVE · ANGKA MASIH BERGERAK SAMPAI 31 DES" : "EDISI FINAL"}
      </p>
      <p className="mt-10 font-display text-[min(28vw,9rem)] font-medium leading-none tracking-tight">{data.year}</p>
      <h1 className="mt-4 font-display text-2xl">{TITLE}</h1>
      <p className={`mt-2 font-hand text-2xl ${ACCENT}`}>{line}</p>
      <p className={`mt-6 ${SOFT}`}>{names}</p>
      <p className={`mt-1 font-mono text-xs ${FAINT}`}>
        {dateLabel(data.window.from)} – 31 Desember {data.year}
      </p>
      <div className="mt-12 flex flex-col items-center gap-3">
        <button type="button" onClick={() => onStart(1)} className={`${BTN} px-8 text-base`}>
          mulai ♡
        </button>
        {resumeAt > 1 && (
          <button type="button" onClick={() => onStart(resumeAt)} className={`text-sm underline ${SOFT}`}>
            lanjut dari halaman {resumeAt + 1}
          </button>
        )}
      </div>
    </div>
  );
}

function Numbers({ data }: { data: WrappedData }) {
  const items = STAT_KEYS.map((k) => ({ k, n: data.snapshot.stats[k] })).filter((x) => x.n > 0);
  return (
    <>
      <H
        eyebrow="tahun kita dalam angka"
        title={items.length ? "Bukan pencapaian. Cuma jejak." : "Angkanya masih sepi."}
        sub={items.length ? "Ketuk salah satu untuk membuka tempatnya." : "Nggak apa-apa. Tahun ini baru mulai buat kita."}
      />
      <div className="grid grid-cols-2 gap-3">
        {items.map(({ k, n }) => {
          const l = STAT_LABELS[k];
          return (
            <Link key={k} href={l.href} className={`${CARD} block px-4 py-4 transition hover:border-[#eda9b2]/40`}>
              <span className="text-xl" aria-hidden>
                {l.emoji}
              </span>
              <span className="mt-1 block font-display text-4xl font-medium">{n}</span>
              <span className={`text-sm ${SOFT}`}>{l.one}</span>
            </Link>
          );
        })}
      </div>
    </>
  );
}

type MomentItem = { key: string; label: string; date: string; reason: string; href: string | null; image?: string | null; mineId?: string };

function nameOf(data: WrappedData, id: string) {
  return id === data.me.id ? "kamu" : (data.partner?.name ?? "dia");
}

function momentGroups(data: WrappedData) {
  const loved: MomentItem[] = [];
  const pickers = new Map<string, Highlight[]>();
  for (const h of data.highlights.filter((h) => h.type === "memorable" && h.footprint)) {
    pickers.set(h.sourceId!, [...(pickers.get(h.sourceId!) ?? []), h]);
  }
  for (const [id, hs] of pickers) {
    const f = hs[0].footprint!;
    const both = new Set(hs.map((h) => h.by)).size > 1;
    loved.push({
      key: `m:${id}`,
      label: footLabel(f),
      date: f.date,
      reason: both ? "kalian berdua menandainya" : `${nameOf(data, hs[0].by)} menandainya`,
      href: f.href,
      image: f.preview?.image,
      mineId: hs.find((h) => h.by === data.me.id)?.id,
    });
  }
  const featured = data.road.find((f) => f.id === data.featuredMemoryId);
  if (featured && !pickers.has(featured.id)) {
    loved.push({ key: "featured", label: footLabel(featured), date: featured.date, reason: "kenangan pilihan di Little Universe", href: featured.href, image: featured.preview?.image });
  }
  const pick = (kinds: Footprint["kind"][], n: number, reason: (f: Footprint) => string) =>
    data.road
      .filter((f) => kinds.includes(f.kind))
      .slice(-n)
      .map((f) => ({ key: f.id, label: footLabel(f), date: f.date, reason: reason(f), href: f.href, image: f.preview?.image }));

  const unexpected = pick(["meanwhile", "song"], 3, () => "datang dari Meanwhile, nggak direncanakan");
  const little = pick(["photobooth", "watch"], 4, (f) => (f.kind === "watch" ? "nonton bareng" : "satu sesi photobooth berdua"));
  const milestones: MomentItem[] = [
    ...pick(["flame"], 4, () => "api kecil kita sampai di sini"),
    ...data.highlights
      .filter((h) => h.type === "milestone")
      .map((h) => ({
        key: h.id,
        label: h.footprint ? footLabel(h.footprint) : h.title!,
        date: h.date ?? h.footprint?.date ?? "",
        reason: `ditambahkan ${nameOf(data, h.by)}`,
        href: h.footprint?.href ?? null,
        mineId: h.by === data.me.id ? h.id : undefined,
      })),
  ].sort((a, b) => (a.date < b.date ? -1 : 1));
  return [
    { title: "Paling berkesan", items: loved },
    { title: "Yang nggak disangka", items: unexpected },
    { title: "Momen-momen kecil", items: little },
    { title: "Tonggak", items: milestones },
  ];
}

function MomentRow({ item, year, editable, onChange }: { item: MomentItem; year: number; editable: boolean; onChange: () => void }) {
  const [pending, start] = useTransition();
  const body = (
    <>
      {item.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.image} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-lg">{item.label}</span>
        <span className={`block text-sm ${SOFT}`}>
          {item.date && `${dateLabel(item.date)} · `}
          {item.reason}
        </span>
      </span>
    </>
  );
  return (
    <li className={`${CARD} flex items-center gap-3 px-3 py-3`}>
      {item.href ? (
        <Link href={item.href} className="flex min-w-0 flex-1 items-center gap-3">
          {body}
        </Link>
      ) : (
        <span className="flex min-w-0 flex-1 items-center gap-3">{body}</span>
      )}
      {editable && item.mineId && (
        <button
          type="button"
          disabled={pending}
          aria-label={`Lepas tanda ${item.label}`}
          onClick={() => start(async () => void (await removeHighlight(year, item.mineId!), onChange()))}
          className={`grid size-9 shrink-0 place-items-center rounded-full ${FAINT} hover:bg-white/10`}
        >
          ✕
        </button>
      )}
    </li>
  );
}

function Moments({ data, onChange }: { data: WrappedData; onChange: () => void }) {
  const groups = momentGroups(data).filter((g) => g.items.length > 0);
  const [picking, setPicking] = useState(false);
  return (
    <>
      <H eyebrow="momen paling berkesan" title="Yang bikin tahun ini terasa." sub="Tiap momen ada alasannya, diambil dari yang benar-benar terjadi." />
      {groups.length === 0 && <Empty>Belum ada yang ditandai. Pilih satu yang paling kamu ingat.</Empty>}
      <div className="flex flex-col gap-6">
        {groups.map((g) => (
          <div key={g.title}>
            <h3 className={`mb-2 font-mono text-xs tracking-[0.2em] uppercase ${FAINT}`}>{g.title}</h3>
            <ul className="flex flex-col gap-2">
              {g.items.map((it) => (
                <MomentRow key={it.key} item={it} year={data.year} editable={data.editable} onChange={onChange} />
              ))}
            </ul>
          </div>
        ))}
      </div>
      {data.editable && data.road.length > 0 && (
        <button type="button" onClick={() => setPicking(true)} className={`${BTN} mt-6 self-start`}>
          + tandai momen
        </button>
      )}
      {picking && (
        <Picker data={data} title="Momen mana yang paling berkesan?" type="memorable" onClose={() => setPicking(false)} onDone={onChange} />
      )}
    </>
  );
}

function Months({ data }: { data: WrappedData }) {
  return (
    <>
      <H eyebrow="bulan demi bulan" title="Tiap bulan punya ceritanya sendiri." />
      <ol className="flex flex-col gap-3">
        {data.snapshot.months.map(({ month, counts }) => {
          const chips = MONTH_KEYS.filter((k) => counts[k] > 0);
          const things = data.road.filter((f) => f.date.startsWith(month) && f.kind !== "flame").slice(0, 3);
          const quiet = chips.length === 0 && things.length === 0;
          return (
            <li key={month} className={`${CARD} px-4 py-4`}>
              <p className="font-display text-xl">{monthLabel(month)}</p>
              {quiet ? (
                <p className={`mt-1 ${SOFT}`}>Bulan yang tenang. Kadang memang begitu.</p>
              ) : (
                <>
                  {chips.length > 0 && (
                    <p className={`mt-1 text-sm ${SOFT}`}>
                      {chips.map((k) => `${STAT_LABELS[k].emoji} ${counts[k]} ${STAT_LABELS[k].one}`).join(" · ")}
                    </p>
                  )}
                  {things.length > 0 && (
                    <ul className="mt-2 flex flex-col gap-1">
                      {things.map((f) => (
                        <li key={f.id} className="truncate">
                          {kindEmoji(f)} {footLabel(f)}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

function Details({ data }: { data: WrappedData }) {
  const { songs, watched, knowings } = data.details;
  const busiest = [...data.snapshot.months]
    .map((m) => ({ m: m.month, n: MONTH_KEYS.reduce((a, k) => a + m.counts[k], 0) }))
    .sort((a, b) => b.n - a.n)[0];
  return (
    <>
      <H eyebrow="hal-hal kecil" title="Detail yang mungkin terlewat." />
      <div className="flex flex-col gap-4">
        <div className={`${CARD} px-4 py-4`}>
          <p className={`font-mono text-xs tracking-[0.2em] ${FAINT}`}>🎧 LAGU</p>
          {songs.length ? (
            <ul className="mt-2 flex flex-col gap-1">
              {songs.map((s) => (
                <li key={s.label}>
                  {s.label}
                  {s.count > 1 && <span className={FAINT}> · {s.count}×</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className={`mt-1 ${SOFT}`}>Belum ada lagu yang dibagi tahun ini. Mungkin tahun depan.</p>
          )}
        </div>
        <div className={`${CARD} px-4 py-4`}>
          <p className={`font-mono text-xs tracking-[0.2em] ${FAINT}`}>🎬 YANG KITA TONTON</p>
          {watched.length ? (
            <p className="mt-2">{watched.join(" · ")}</p>
          ) : (
            <p className={`mt-1 ${SOFT}`}>Belum ada tontonan yang disimpan.</p>
          )}
        </div>
        <div className={`${CARD} px-4 py-4`}>
          <p className={`font-mono text-xs tracking-[0.2em] ${FAINT}`}>🫶 YANG KITA PELAJARI TENTANG SATU SAMA LAIN</p>
          {knowings.length ? (
            <ul className="mt-2 flex flex-col gap-1">
              {knowings.map((k, i) => (
                <li key={i}>
                  {k.emoji ?? "•"} {k.label} <span className={FAINT}>· tulisan {k.mine ? "kamu" : (data.partner?.name ?? "dia")}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={`mt-1 ${SOFT}`}>
              Belum ada yang ditulis di “Things I Know About You”. <Link href="/journey" className="underline">Tulis satu?</Link>
            </p>
          )}
        </div>
        {busiest && busiest.n > 0 && (
          <p className={SOFT}>
            Bulan paling ramai: <span className={INK}>{monthLabel(busiest.m)}</span>.
          </p>
        )}
      </div>
    </>
  );
}

function Words({ data, onChange }: { data: WrappedData; onChange: () => void }) {
  const quotes = data.highlights.filter((h) => h.type === "quote");
  const [picking, setPicking] = useState(false);
  const title = (id: string | null) => data.quoteSources.find((s) => s.id === id)?.title;
  return (
    <>
      <H eyebrow="kata-kata yang tertinggal" title="Yang pernah kita tulis." sub="Hanya dari surat yang sudah dibuka dan kenangan yang kalian berdua bisa baca." />
      {quotes.length === 0 && (
        <Empty>
          {data.quoteSources.length
            ? "Belum ada kutipan yang dipilih."
            : "Tahun ini belum ada surat yang sudah dibuka atau kenangan yang bercerita."}
        </Empty>
      )}
      <ul className="flex flex-col gap-4">
        {quotes.map((q) => (
          <li key={q.id} className={`${CARD} px-5 py-5`}>
            <p className="font-display text-xl leading-snug">“{q.quote}”</p>
            <p className={`mt-2 text-sm ${SOFT}`}>
              dari {title(q.sourceId)} · dipilih {nameOf(data, q.by)}
            </p>
            {data.editable && q.by === data.me.id && <RemoveLink year={data.year} id={q.id} onChange={onChange} />}
          </li>
        ))}
      </ul>
      {data.editable && data.quoteSources.length > 0 && (
        <button type="button" onClick={() => setPicking(true)} className={`${BTN} mt-6 self-start`}>
          + pilih kutipan
        </button>
      )}
      {picking && <QuotePicker data={data} onClose={() => setPicking(false)} onDone={onChange} />}
    </>
  );
}

function RemoveLink({ year, id, onChange }: { year: number; id: string; onChange: () => void }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => void (await removeHighlight(year, id), onChange()))}
      className={`mt-2 text-sm underline ${FAINT}`}
    >
      lepas
    </button>
  );
}

function Firsts({ data, onChange }: { data: WrappedData; onChange: () => void }) {
  const firsts = data.road.filter((f) => f.first);
  const customs = data.highlights.filter((h) => h.type === "milestone" && !h.sourceId);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <H eyebrow="yang pertama" title="Hal-hal pertama kita." sub="Yang tercatat di sini, plus yang kalian tambahkan sendiri." />
      {firsts.length === 0 && customs.length === 0 && <Empty>Belum ada “pertama kali” yang tercatat tahun ini.</Empty>}
      <ul className="flex flex-col gap-2">
        {firsts.map((f) => (
          <li key={f.id} className={`${CARD} flex items-center gap-3 px-4 py-3`}>
            <span className="text-xl" aria-hidden>
              {kindEmoji(f)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate">{KIND_META[f.kind].firstTitle}</span>
              <span className={`text-sm ${SOFT}`}>
                {dateLabel(f.date)}
                {f.label ? ` · ${f.label}` : ""}
              </span>
            </span>
          </li>
        ))}
        {customs.map((h) => (
          <li key={h.id} className={`${CARD} flex items-center gap-3 px-4 py-3`}>
            <span className="text-xl" aria-hidden>
              ✦
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate">{h.title}</span>
              <span className={`text-sm ${SOFT}`}>
                {h.date && dateLabel(h.date)} · ditambahkan {nameOf(data, h.by)}
              </span>
            </span>
            {data.editable && h.by === data.me.id && <RemoveLink year={data.year} id={h.id} onChange={onChange} />}
          </li>
        ))}
      </ul>
      {data.editable && (
        <form
          className={`${CARD} mt-6 flex flex-col gap-2 px-4 py-4`}
          onSubmit={(e) => {
            e.preventDefault();
            setErr(null);
            start(async () => {
              const r = await addHighlight(data.year, { kind: "custom", title, date });
              if (r.error) setErr(r.error);
              else {
                setTitle("");
                setDate("");
                onChange();
              }
            });
          }}
        >
          <p className={`text-sm ${SOFT}`}>Ada momen yang nggak tercatat di aplikasi? Tambahkan.</p>
          <input className={FIELD} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="mis. pertama kali ketemu keluarganya" aria-label="Nama momen" required />
          <input className={FIELD} type="date" value={date} min={data.window.from} max={`${data.year}-12-31`} onChange={(e) => setDate(e.target.value)} aria-label="Tanggal" required />
          {err && <p className="text-sm text-[#f3a6a6]">{err}</p>}
          <button type="submit" disabled={pending} className={`${BTN} self-start`}>
            {pending ? "menyimpan…" : "tambahkan"}
          </button>
        </form>
      )}
    </>
  );
}

function People({ data }: { data: WrappedData }) {
  const people = [data.me, ...(data.partner ? [data.partner] : [])];
  return (
    <>
      <H eyebrow="orang-orang di balik momen" title="Dua cara hadir." sub="Bukan lomba. Cuma cara masing-masing ada untuk yang lain." />
      <div className="grid gap-3 sm:grid-cols-2">
        {people.map((p) => {
          const c = data.snapshot.people[p.id];
          const rows = c ? PERSON_KEYS.filter((k) => c[k] > 0) : [];
          return (
            <div key={p.id} className={`${CARD} px-4 py-4`}>
              <p className="font-display text-xl">{p.name}</p>
              {rows.length ? (
                <ul className={`mt-2 flex flex-col gap-1 ${SOFT}`}>
                  {rows.map((k) => (
                    <li key={k}>
                      {STAT_LABELS[k].emoji} {c![k]} {STAT_LABELS[k].one}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={`mt-2 ${SOFT}`}>Hadir dengan caranya sendiri.</p>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

function Chapter({ data, onChange }: { data: WrappedData; onChange: () => void }) {
  const picks = data.highlights.filter((h) => h.type === "chapter" && h.footprint);
  const mine = picks.find((h) => h.by === data.me.id);
  const theirs = picks.find((h) => h.by !== data.me.id);
  const same = mine && theirs && mine.sourceId === theirs.sourceId;
  const candidate = useMemo(
    () =>
      data.road.find((f) => f.id === data.featuredMemoryId) ??
      data.road.find((f) => f.kind === "memory" && f.preview?.image) ??
      null,
    [data.road, data.featuredMemoryId],
  );
  const [picking, setPicking] = useState(false);
  const [pending, start] = useTransition();

  const card = (f: Footprint, note: string) => (
    <div className={`${CARD} overflow-hidden`}>
      {f.preview?.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={f.preview.image} alt="" className="aspect-[4/3] w-full object-cover" />
      )}
      <div className="px-4 py-4">
        <p className="font-display text-2xl">{footLabel(f)}</p>
        <p className={`mt-1 text-sm ${SOFT}`}>
          {dateLabel(f.date)} · {note}
        </p>
      </div>
    </div>
  );

  return (
    <>
      <H eyebrow="bab favorit" title="Kalau tahun ini sebuah buku, bab mana yang paling kamu suka?" />
      <div className="flex flex-col gap-4">
        {same && card(mine!.footprint!, "kalian memilih bab yang sama ♡")}
        {!same && mine && card(mine.footprint!, "pilihanmu")}
        {!same && theirs && card(theirs.footprint!, `pilihan ${data.partner?.name ?? "dia"}`)}
        {!mine && !theirs && candidate && (
          <>
            {card(candidate, "usulan dari data, pilih kalau setuju")}
            {data.editable && (
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    await addHighlight(data.year, { kind: "footprint", type: "chapter", sourceId: candidate.id });
                    onChange();
                  })
                }
                className={`${BTN} self-start`}
              >
                ya, ini bab favoritku
              </button>
            )}
          </>
        )}
        {!mine && !theirs && !candidate && <Empty>Belum ada bab yang dipilih.</Empty>}
      </div>
      {data.editable && data.road.length > 0 && (
        <button type="button" onClick={() => setPicking(true)} className={`mt-4 self-start text-sm underline ${SOFT}`}>
          {mine ? "ganti pilihanku" : "pilih yang lain"}
        </button>
      )}
      {picking && <Picker data={data} title="Bab favoritmu tahun ini?" type="chapter" onClose={() => setPicking(false)} onDone={onChange} />}
    </>
  );
}

function Questions({
  data,
  title,
  questions,
  onChange,
}: {
  data: WrappedData;
  title: string;
  questions: readonly { key: string; q: string }[];
  onChange: () => void;
}) {
  return (
    <>
      <H eyebrow="refleksi" title={title} sub="Jawabanmu cuma kamu yang bisa baca, sampai kamu memilih membaginya." />
      <div className="flex flex-col gap-4">
        {questions.map((q) => (
          <Answer key={q.key} data={data} qkey={q.key} question={q.q} onChange={onChange} />
        ))}
      </div>
    </>
  );
}

function Answer({ data, qkey, question, onChange }: { data: WrappedData; qkey: string; question: string; onChange: () => void }) {
  const saved = data.responses.mine[qkey];
  const [text, setText] = useState(saved?.answer ?? "");
  const [shared, setShared] = useState(saved?.shared ?? false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const theirs = data.responses.partner[qkey];
  const dirty = text.trim() !== (saved?.answer ?? "") || shared !== (saved?.shared ?? false);

  return (
    <div className={`${CARD} px-4 py-4`}>
      <label htmlFor={`q-${qkey}`} className="font-display text-lg">
        {question}
      </label>
      {data.editable ? (
        <>
          <textarea
            id={`q-${qkey}`}
            className={`${FIELD} mt-2 min-h-24`}
            value={text}
            maxLength={1500}
            onChange={(e) => setText(e.target.value)}
            placeholder="tulis pelan-pelan…"
          />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <label className={`flex items-center gap-2 text-sm ${SOFT}`}>
              <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} className="size-4 accent-[#eda9b2]" />
              bagikan ke {data.partner?.name ?? "dia"}
            </label>
            <button
              type="button"
              disabled={pending || !dirty}
              onClick={() =>
                start(async () => {
                  const r = await saveResponse(data.year, { key: qkey, answer: text, shared });
                  setMsg(r.error ?? "tersimpan ♡");
                  if (!r.error) onChange();
                })
              }
              className={BTN}
            >
              {pending ? "menyimpan…" : "simpan"}
            </button>
            {msg && <span className={`text-sm ${FAINT}`} role="status">{msg}</span>}
          </div>
        </>
      ) : (
        <p className={`mt-2 whitespace-pre-line ${saved ? "" : SOFT}`}>{saved?.answer ?? "Nggak dijawab."}</p>
      )}
      {theirs && (
        <div className="mt-3 border-t border-[#f4ead9]/10 pt-3">
          <p className={`text-sm ${FAINT}`}>jawaban {data.partner?.name ?? "dia"}</p>
          <p className="mt-1 whitespace-pre-line">{theirs}</p>
        </div>
      )}
    </div>
  );
}

function NextChapter({ data, onChange }: { data: WrappedData; onChange: () => void }) {
  const next = data.year + 1;
  return (
    <>
      <Questions data={data} title={`Menuju ${next}`} questions={NEXT} onChange={onChange} />
      <Link
        href={`/capsule?open=${next}-12-25&title=${encodeURIComponent(`Dibuka di akhir ${next}`)}`}
        className={`${CARD} mt-4 block px-4 py-4 transition hover:border-[#eda9b2]/40`}
      >
        <p className="font-display text-lg">🕰️ Tulis surat untuk dibuka tahun depan</p>
        <p className={`text-sm ${SOFT}`}>Lewat Kapsul Waktu, tersegel sampai 25 Desember {next}.</p>
      </Link>
    </>
  );
}

function Final({ data, onReplay, onSave }: { data: WrappedData; onReplay: () => void; onSave: () => void }) {
  return (
    <div className="text-center">
      <p className={`font-hand text-2xl ${ACCENT}`}>sampai di sini dulu</p>
      <h2 className="mt-2 font-display text-4xl font-medium text-balance">Terima kasih sudah ada di {data.year}.</h2>
      <p className={`mt-3 ${SOFT}`}>
        {data.phase === "live"
          ? "Tahunnya belum habis. Angka-angkanya masih bisa bertambah sampai 31 Desember."
          : "Tahun ini sudah disimpan apa adanya."}
      </p>
      <div className="mt-10 flex flex-col items-center gap-3">
        <button type="button" onClick={onSave} className={`${BTN} px-8`}>
          ↓ simpan kartu
        </button>
        <button type="button" onClick={onReplay} className={BTN}>
          ↺ ulang dari awal
        </button>
        <Link href="/wrapped" className={`text-sm underline ${SOFT}`}>
          tahun-tahun kita
        </Link>
      </div>
    </div>
  );
}

// ------------------------------------------------------------- reactions --

function Reactions({ data, page, onChange }: { data: WrappedData; page: PageKey; onChange: () => void }) {
  const [mine, setMine] = useState<WrappedReaction | undefined>(data.reactions.mine[page]);
  const [pending, start] = useTransition();
  const theirs = data.reactions.partner[page];
  const t = REACTIONS.find((r) => r.key === theirs);
  return (
    <div className="mt-8 border-t border-[#f4ead9]/10 pt-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Reaksi untuk halaman ini">
        {REACTIONS.map((r) => (
          <button
            key={r.key}
            type="button"
            disabled={pending}
            aria-pressed={mine === r.key}
            onClick={() => {
              const next = mine === r.key ? null : r.key;
              setMine(next ?? undefined);
              start(async () => {
                await react(data.year, page, next);
                onChange();
              });
            }}
            className={`rounded-full border px-3 py-1.5 text-sm transition ${
              mine === r.key ? "border-[#eda9b2]/70 bg-[#eda9b2]/15 text-[#f4ead9]" : `border-[#f4ead9]/15 ${SOFT} hover:border-[#f4ead9]/40`
            }`}
          >
            {r.emoji} {r.label}
          </button>
        ))}
      </div>
      {t && (
        <p className={`mt-2 text-sm ${FAINT}`}>
          {data.partner?.name ?? "dia"}: {t.emoji} {t.label}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- pickers --

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[80vh] w-full max-w-lg flex-col rounded-t-3xl bg-[#1d1824] p-5 text-[#f4ead9] sm:rounded-3xl"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="font-display text-xl">{title}</p>
          <button type="button" onClick={onClose} aria-label="Tutup" className={`grid size-9 place-items-center rounded-full ${SOFT} hover:bg-white/10`}>
            ✕
          </button>
        </div>
        <div className="overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function Picker({
  data,
  title,
  type,
  onClose,
  onDone,
}: {
  data: WrappedData;
  title: string;
  type: "memorable" | "chapter";
  onClose: () => void;
  onDone: () => void;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const items = data.road.filter((f) => f.kind !== "flame").slice().reverse();
  return (
    <Sheet title={title} onClose={onClose}>
      {err && <p className="mb-2 text-sm text-[#f3a6a6]">{err}</p>}
      <ul className="flex flex-col gap-1">
        {items.map((f) => (
          <li key={f.id}>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await addHighlight(data.year, { kind: "footprint", type, sourceId: f.id });
                  if (r.error) return setErr(r.error);
                  onDone();
                  onClose();
                })
              }
              className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/5"
            >
              <span className="text-lg" aria-hidden>
                {kindEmoji(f)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{footLabel(f)}</span>
                <span className={`text-xs ${FAINT}`}>{dateLabel(f.date)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function QuotePicker({ data, onClose, onDone }: { data: WrappedData; onClose: () => void; onDone: () => void }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <Sheet title="Pilih satu kalimat" onClose={onClose}>
      {err && <p className="mb-2 text-sm text-[#f3a6a6]">{err}</p>}
      <div className="flex flex-col gap-4">
        {data.quoteSources.map((s) => (
          <div key={s.id}>
            <p className={`font-mono text-xs ${FAINT}`}>
              {s.id.startsWith("letter:") ? "💌" : "🌷"} {s.title} · {dateLabel(s.date)}
            </p>
            <ul className="mt-1 flex flex-col gap-1">
              {s.sentences.map((t) => (
                <li key={t}>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      start(async () => {
                        const r = await addHighlight(data.year, { kind: "quote", sourceId: s.id, quote: t });
                        if (r.error) return setErr(r.error);
                        onDone();
                        onClose();
                      })
                    }
                    className="w-full rounded-xl px-2 py-2 text-left hover:bg-white/5"
                  >
                    “{t}”
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Sheet>
  );
}
