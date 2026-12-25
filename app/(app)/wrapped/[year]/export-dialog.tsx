"use client";

import { useEffect, useState } from "react";
import { isNativeApp, nativeShareFile } from "@/lib/native-share";
import { MONTH_KEYS, STAT_KEYS } from "@/lib/wrapped/logic";
import type { WrappedData } from "@/lib/wrapped/queries";
import { logExport } from "../actions";
import { MONTH_NAMES, STAT_LABELS, TITLE } from "../wrapped-config";

type Part = "numbers" | "moment" | "months" | "together";
const PARTS: { key: Part; label: string }[] = [
  { key: "numbers", label: "angka-angka" },
  { key: "moment", label: "bab favorit" },
  { key: "months", label: "bulan paling ramai" },
  { key: "together", label: "nama kita" },
];

/** What the card may say — only counts + labels the viewer can already see. */
function cardContent(data: WrappedData) {
  const stats = STAT_KEYS.filter((k) => data.snapshot.stats[k] > 0)
    .slice(0, 5)
    .map((k) => `${STAT_LABELS[k].emoji} ${data.snapshot.stats[k]} ${STAT_LABELS[k].one}`);
  const chapter =
    data.highlights.find((h) => h.type === "chapter" && h.by === data.me.id)?.footprint ??
    data.highlights.find((h) => h.type === "chapter")?.footprint ??
    data.highlights.find((h) => h.type === "memorable")?.footprint ??
    null;
  const busiest = [...data.snapshot.months]
    .map((m) => ({ m: m.month, n: MONTH_KEYS.reduce((a, k) => a + m.counts[k], 0) }))
    .sort((a, b) => b.n - a.n)[0];
  return {
    stats,
    moment: chapter?.label ?? null,
    month: busiest && busiest.n > 0 ? `${MONTH_NAMES[+busiest.m.slice(5, 7) - 1]} paling ramai` : null,
    names: [data.me.name, data.partner?.name].filter(Boolean).join(" × "),
  };
}

export function ExportDialog({ data, onClose }: { data: WrappedData; onClose: () => void }) {
  const content = cardContent(data);
  const available = PARTS.filter(
    (p) =>
      (p.key === "numbers" && content.stats.length) ||
      (p.key === "moment" && content.moment) ||
      (p.key === "months" && content.month) ||
      p.key === "together",
  );
  const [on, setOn] = useState<Set<Part>>(() => new Set(available.map((p) => p.key)));
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const key = [...on].sort().join(",");

  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    render(data.year, content, on).then((b) => {
      if (!alive) return;
      made = URL.createObjectURL(b);
      setBlob(b);
      setUrl(made);
    });
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function share() {
    if (!blob) return;
    setBusy(true);
    setNote(null);
    const name = `our-year-${data.year}.png`;
    let out: "shared" | "downloaded" | "cancelled" = "downloaded";
    try {
      if (isNativeApp()) out = await nativeShareFile(blob, name, TITLE);
      else {
        const file = new File([blob], name, { type: "image/png" });
        let shared = false;
        if (navigator.canShare?.({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title: TITLE });
            out = "shared";
            shared = true;
          } catch (err) {
            if (err instanceof DOMException && err.name === "AbortError") {
              out = "cancelled";
              shared = true;
            }
          }
        }
        if (!shared) {
          const a = document.createElement("a");
          a.href = url!;
          a.download = name;
          a.click();
        }
      }
      if (out !== "cancelled") {
        void logExport(data.year, [...on]);
        setNote(out === "downloaded" ? "Tersimpan ✓" : "Terkirim ♡");
      }
    } catch {
      setNote("Gagal membuat gambar. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Simpan kartu"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-3xl bg-[#1d1824] p-5 text-[#f4ead9] sm:rounded-3xl"
      >
        <div className="flex items-center justify-between">
          <p className="font-display text-xl">Simpan kartu</p>
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid size-9 place-items-center rounded-full text-[#cdbfae] hover:bg-white/10">
            ✕
          </button>
        </div>
        <div className="mx-auto aspect-[9/16] w-48 overflow-hidden rounded-xl bg-black/30">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url && <img src={url} alt="Pratinjau kartu" className="size-full object-cover" />}
        </div>
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-2 text-sm text-[#cdbfae]">Yang ikut di kartu:</legend>
          {available.map((p) => (
            <label key={p.key} className="flex items-center gap-2 rounded-full border border-[#f4ead9]/15 px-3 py-1.5 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-[#eda9b2]"
                checked={on.has(p.key)}
                onChange={(e) => {
                  const next = new Set(on);
                  if (e.target.checked) next.add(p.key);
                  else if (next.size > 1) next.delete(p.key);
                  setOn(next);
                }}
              />
              {p.label}
            </label>
          ))}
        </fieldset>
        <p className="text-xs text-[#a89a8b]">Kartu tidak pernah dibagikan otomatis. Kamu yang memilih ke mana.</p>
        <button
          type="button"
          disabled={!blob || busy}
          onClick={share}
          className="rounded-full bg-[#eda9b2] px-5 py-3 font-medium text-[#2b1a24] disabled:opacity-50"
        >
          {busy ? "menyiapkan…" : "bagikan / simpan"}
        </button>
        {note && (
          <p role="status" className="text-center text-sm text-[#cdbfae]">
            {note}
          </p>
        )}
      </div>
    </div>
  );
}

async function render(year: number, c: ReturnType<typeof cardContent>, on: Set<Part>): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  const font = (v: string, fb: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || fb;
  const display = font("--font-fraunces", "Georgia, serif");
  const hand = font("--font-caveat", "cursive");
  const mono = font("--font-plex-mono", "ui-monospace, monospace");
  const f = {
    year: `500 260px ${display}`,
    title: `600 72px ${hand}`,
    mono: `500 36px ${mono}`,
    stat: `500 52px ${display}`,
    moment: `500 64px ${display}`,
  };
  try {
    await Promise.all(Object.values(f).map((x) => document.fonts.load(x)));
  } catch {
    // whatever is resolved
  }
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#1f1a33");
  bg.addColorStop(0.6, "#3a2440");
  bg.addColorStop(1, "#5a2f3a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 360, 20, W / 2, 360, 520);
  glow.addColorStop(0, "rgba(242,201,138,0.3)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 1000);

  ctx.textAlign = "center";
  ctx.fillStyle = "#fdf3e3";
  ctx.font = f.year;
  ctx.fillText(String(year), W / 2, 520);
  ctx.font = f.title;
  ctx.fillStyle = "#eda9b2";
  ctx.fillText("our year in moments. ♡", W / 2, 640);

  let y = 800;
  if (on.has("together") && c.names) {
    ctx.font = f.mono;
    ctx.fillStyle = "#e9d7c3";
    ctx.fillText(c.names, W / 2, y);
    y += 110;
  }
  if (on.has("numbers")) {
    ctx.font = f.stat;
    ctx.fillStyle = "#fdf3e3";
    for (const s of c.stats) {
      ctx.fillText(s, W / 2, y, W - 140);
      y += 84;
    }
    y += 40;
  }
  if (on.has("moment") && c.moment) {
    ctx.font = f.mono;
    ctx.fillStyle = "rgba(233,215,195,0.7)";
    ctx.fillText("BAB FAVORIT", W / 2, y);
    y += 80;
    ctx.font = f.moment;
    ctx.fillStyle = "#fdf3e3";
    for (const l of wrap(ctx, c.moment, W - 200).slice(0, 2)) {
      ctx.fillText(l, W / 2, y);
      y += 78;
    }
    y += 30;
  }
  if (on.has("months") && c.month) {
    ctx.font = f.mono;
    ctx.fillStyle = "#f2cfae";
    ctx.fillText(c.month, W / 2, Math.min(y + 20, H - 220));
  }

  ctx.font = `600 52px ${hand}`;
  ctx.fillStyle = "#e8a08a";
  ctx.fillText("a little place made for us", W / 2, H - 100);

  return new Promise<Blob>((resolve, reject) =>
    cv.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not export"))), "image/png"),
  );
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const w of text.split(" ")) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > max && line) {
      out.push(line);
      line = w;
    } else line = t;
  }
  if (line) out.push(line);
  return out;
}
