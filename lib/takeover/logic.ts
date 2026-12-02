/** Hari Ini Punya Kamu — pure rules for the app takeover (no IO). */
import { z } from "zod";

export const NOTE_PAGES = ["home", "diary", "calendar", "profile", "letter"] as const;
export type NotePage = (typeof NOTE_PAGES)[number];

export const NOTE_PAGE_LABEL: Record<NotePage, string> = {
  home: "Home",
  diary: "Diary",
  calendar: "Calendar",
  profile: "Profile",
  letter: "Surat",
};

const PAGE_PATH: Record<NotePage, string> = {
  home: "/",
  diary: "/diary",
  calendar: "/calendar",
  profile: "/profile",
  letter: "/letter",
};

/** Pages with their own night palette — the takeover leaves them alone. */
const CINEMATIC = ["/road", "/someday", "/journey", "/bloom", "/hold", "/stay"];

export function isCinematic(pathname: string): boolean {
  return CINEMATIC.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** The author's note for the page being viewed, if any. */
export function noteFor(pathname: string, notes: Partial<Record<NotePage, string>>): string | null {
  for (const page of NOTE_PAGES) {
    const path = PAGE_PATH[page];
    const hit = path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);
    if (hit) return notes[page] ?? null;
  }
  return null;
}

export const CLOSING_HOUR = 20;
/** The closing line shows from 20:00 in her timezone. */
export const showClosing = (hour: number, closing: string | null) => !!closing && hour >= CLOSING_HOUR;

/** Edits are allowed only while the day is still ahead (in her timezone). */
export const canEdit = (day: string, keeperToday: string) => day > keeperToday;

export const defaultAppName = (nickname: string) => `${nickname}'s universe`;

// ---- colour presets ---------------------------------------------------------
type Tone = { accent: string; accentInk: string; blush: string };
export type Preset = { label: string; light: Tone; dark: Tone };

export const PRESETS = {
  rose: {
    label: "pink",
    light: { accent: "#eaa5b3", accentInk: "#984657", blush: "#f6d3da" },
    dark: { accent: "#eaa5b3", accentInk: "#f2a9ba", blush: "#4a2f36" },
  },
  latte: {
    label: "cream",
    light: { accent: "#e8c59c", accentInk: "#85562a", blush: "#f3e2cc" },
    dark: { accent: "#e8c59c", accentInk: "#e9c194", blush: "#45372a" },
  },
  abu: {
    label: "abu-abu",
    light: { accent: "#c7ccd5", accentInk: "#525b69", blush: "#e4e6ea" },
    dark: { accent: "#c7ccd5", accentInk: "#bcc3cf", blush: "#363a41" },
  },
  lilac: {
    label: "lilac",
    light: { accent: "#cfb9e7", accentInk: "#6b4c90", blush: "#ece1f5" },
    dark: { accent: "#cfb9e7", accentInk: "#cdb5ea", blush: "#3c3248" },
  },
} satisfies Record<string, Preset>;
export type AccentKey = keyof typeof PRESETS;
export const ACCENT_KEYS = Object.keys(PRESETS) as AccentKey[];

/** Scoped CSS that recolours the accent tokens inside `.takeover` for light, dark and system. */
export function presetCss(key: AccentKey, scope = ".takeover"): string {
  const p = PRESETS[key] ?? PRESETS.rose;
  const vars = (t: Tone) => `--accent:${t.accent};--accent-ink:${t.accentInk};--blush:${t.blush};`;
  return [
    `${scope}{${vars(p.light)}}`,
    `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) ${scope}{${vars(p.dark)}}}`,
    `:root[data-theme="dark"] ${scope}{${vars(p.dark)}}`,
  ].join("");
}

// WCAG relative-luminance contrast, for the preset self-check.
function lum(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// ---- validation (mirrors the 0032 check constraints) -----------------------
export const TakeoverSchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pilih tanggalnya dulu."),
  app_name: z.string().trim().min(1, "Nama app-nya diisi ya.").max(40, "Nama app maksimal 40 huruf."),
  accent: z.enum(ACCENT_KEYS as [AccentKey, ...AccentKey[]]),
  greeting: z.string().trim().min(1, "Tulis sapaannya dulu.").max(600, "Sapaan maksimal 600 huruf."),
  notes: z
    .partialRecord(z.enum(NOTE_PAGES), z.string().trim().max(280, "Catatan maksimal 280 huruf."))
    .transform((n) => Object.fromEntries(Object.entries(n).filter(([, v]) => v && v.length > 0)))
    .refine((n) => Object.keys(n).length <= 4, "Maksimal 4 catatan kecil."),
  closing: z.string().trim().max(200, "Penutup maksimal 200 huruf.").optional().or(z.literal("")),
});
export type TakeoverInput = z.input<typeof TakeoverSchema>;
