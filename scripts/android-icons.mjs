/**
 * Generate Android launcher icons from app/icon.svg (no Android Studio needed).
 *   node scripts/android-icons.mjs
 * Writes mipmap-* PNGs: legacy square, round, and the adaptive foreground
 * (envelope only — the blush background comes from ic_launcher_background).
 */
import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";

const RES = "android/app/src/main/res";
const svg = readFileSync("app/icon.svg", "utf8");
// Envelope only (drop the rounded blush tile) for the adaptive foreground.
const glyph = svg.replace(/<rect x="0.5"[^>]*\/>/, "");

const LEGACY = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const ADAPTIVE = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };

for (const [d, size] of Object.entries(LEGACY)) {
  const png = await sharp(Buffer.from(svg), { density: 1200 }).resize(size, size).png().toBuffer();
  writeFileSync(`${RES}/mipmap-${d}/ic_launcher.png`, png);
  const mask = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></svg>`);
  const round = await sharp(Buffer.from(svg.replace('rx="8"', 'rx="16"')), { density: 1200 })
    .resize(size, size)
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
  writeFileSync(`${RES}/mipmap-${d}/ic_launcher_round.png`, round);
}

for (const [d, size] of Object.entries(ADAPTIVE)) {
  // The 66dp safe zone of a 108dp canvas; the glyph sits inside it.
  const inner = Math.round(size * 0.66);
  const g = await sharp(Buffer.from(glyph), { density: 1200 }).resize(inner, inner).png().toBuffer();
  const png = await sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: g, gravity: "center" }])
    .png()
    .toBuffer();
  writeFileSync(`${RES}/mipmap-${d}/ic_launcher_foreground.png`, png);
}
console.log("icons written");
