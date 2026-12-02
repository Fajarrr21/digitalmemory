"use client";
import { isNativeApp, nativeShareFile } from "@/lib/native-share";

/**
 * Monthsary share card — story-sized (1080×1920) PNG: "1 bulan", both names,
 * the month's numbers and its line. OS share sheet on a phone (IG Story / WA
 * Status), a download elsewhere. Manual only — nothing auto-posts.
 */

export type ShareOutcome = "shared" | "downloaded" | "cancelled";

export async function shareMonthsaryCard(opts: {
  title: string; // "1 bulan"
  names: string; // "Fajar × Gita"
  range: string; // "1 Nov – 1 Des 2026"
  stats: string[]; // "💌 4 surat", …
  line: string;
}): Promise<ShareOutcome> {
  const blob = await render(opts);
  const file = new File([blob], `kita-${opts.title.replace(/\s+/g, "-")}.png`, {
    type: "image/png",
  });
  if (isNativeApp()) return nativeShareFile(blob, file.name, "Sejauh Ini, Kita");

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Sejauh Ini, Kita" });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}

async function render({
  title,
  names,
  range,
  stats,
  line,
}: Parameters<typeof shareMonthsaryCard>[0]): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  const font = (v: string, fb: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(v).trim() || fb;
  const display = font("--font-fraunces", "Georgia, serif");
  const hand = font("--font-caveat", "cursive");
  const mono = font("--font-plex-mono", "ui-monospace, monospace");
  const fonts = [`500 160px ${display}`, `500 40px ${mono}`, `500 54px ${display}`, `600 64px ${hand}`];
  try {
    await Promise.all(fonts.map((f) => document.fonts.load(f)));
  } catch {
    // fall back to whatever is resolved
  }

  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");

  // Dusk → warm backdrop, a soft moon-glow up top.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#2a2238");
  bg.addColorStop(0.6, "#3a2632");
  bg.addColorStop(1, "#4a2b30");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 420, 20, W / 2, 420, 420);
  glow.addColorStop(0, "rgba(242,201,138,0.35)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 900);

  // Two dots meeting on one road.
  ctx.strokeStyle = "rgba(253,243,227,0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(140, 420);
  ctx.lineTo(W - 140, 420);
  ctx.stroke();
  for (const [x, col] of [
    [W / 2 - 22, "#f2c98a"],
    [W / 2 + 22, "#e8a0a8"],
  ] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, 420, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#fdf3e3";
  ctx.font = fonts[0];
  ctx.fillText(title, W / 2, 720, W - 120);
  ctx.font = fonts[1];
  ctx.fillStyle = "#e9d7c3";
  ctx.fillText(names, W / 2, 810);
  ctx.fillStyle = "rgba(233,215,195,0.7)";
  ctx.fillText(range, W / 2, 870);

  ctx.font = fonts[2];
  ctx.fillStyle = "#fdf3e3";
  let y = 1030;
  for (const s of stats.slice(0, 6)) {
    ctx.fillText(s, W / 2, y);
    y += 82;
  }

  ctx.font = fonts[3];
  ctx.fillStyle = "#f2cfae";
  y = Math.max(y + 60, 1560);
  for (const l of wrap(ctx, `“${line}”`, W - 220)) {
    ctx.fillText(l, W / 2, y);
    y += 76;
  }

  ctx.font = `600 52px ${hand}`;
  ctx.fillStyle = "#e8a08a";
  ctx.fillText("sejauh ini, kita ♡", W / 2, H - 100);

  return new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not export"))), "image/png"),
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
