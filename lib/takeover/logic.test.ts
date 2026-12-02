import { describe, expect, it } from "vitest";
import {
  ACCENT_KEYS,
  PRESETS,
  TakeoverSchema,
  canEdit,
  contrast,
  isCinematic,
  noteFor,
  presetCss,
  showClosing,
} from "./logic";

const GROUND = { light: ["#fff8ef", "#fbf2e6"], dark: ["#221d1a", "#2a2320"] };

describe("presets keep the app readable", () => {
  for (const key of ACCENT_KEYS) {
    const p = PRESETS[key];
    it(`${key}: accent-ink ≥ 4.5:1 on ground + paper, light and dark`, () => {
      for (const bg of GROUND.light) expect(contrast(p.light.accentInk, bg)).toBeGreaterThanOrEqual(4.5);
      for (const bg of GROUND.dark) expect(contrast(p.dark.accentInk, bg)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${key}: button text #4a2b30 ≥ 4.5:1 on accent`, () => {
      expect(contrast("#4a2b30", p.light.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast("#4a2b30", p.dark.accent)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it("scoped css covers light, system dark and forced dark", () => {
    const css = presetCss("abu");
    expect(css).toContain(".takeover{--accent:#c7ccd5");
    expect(css).toContain("prefers-color-scheme: dark");
    expect(css).toContain(':root[data-theme="dark"] .takeover');
  });
});

describe("where things show", () => {
  const notes = { home: "hai", diary: "d", letter: "l" };
  it("matches the page, home only on /", () => {
    expect(noteFor("/", notes)).toBe("hai");
    expect(noteFor("/diary/2026-12-03", notes)).toBe("d");
    expect(noteFor("/letter", notes)).toBe("l");
    expect(noteFor("/calendar", notes)).toBeNull();
    expect(noteFor("/us", notes)).toBeNull();
  });
  it("leaves cinematic pages alone", () => {
    expect(isCinematic("/road")).toBe(true);
    expect(isCinematic("/hold/abc")).toBe(true);
    expect(isCinematic("/stayed")).toBe(false);
    expect(isCinematic("/")).toBe(false);
  });
  it("closing from 20:00, only if written", () => {
    expect(showClosing(19, "x")).toBe(false);
    expect(showClosing(20, "x")).toBe(true);
    expect(showClosing(23, null)).toBe(false);
  });
  it("edits only before the day", () => {
    expect(canEdit("2026-12-05", "2026-12-04")).toBe(true);
    expect(canEdit("2026-12-04", "2026-12-04")).toBe(false);
  });
});

describe("validation", () => {
  const base = { day: "2026-12-24", app_name: "gita's universe", accent: "rose", greeting: "hai", notes: {}, closing: "" };
  it("accepts a plain one and drops empty notes", () => {
    const r = TakeoverSchema.parse({ ...base, notes: { home: "a", diary: "" } });
    expect(r.notes).toEqual({ home: "a" });
  });
  it("refuses unknown pages, too many notes, long text, unknown colours", () => {
    expect(TakeoverSchema.safeParse({ ...base, notes: { us: "x" } }).success).toBe(false);
    expect(
      TakeoverSchema.safeParse({ ...base, notes: { home: "a", diary: "b", calendar: "c", profile: "d", letter: "e" } }).success,
    ).toBe(false);
    expect(TakeoverSchema.safeParse({ ...base, app_name: "x".repeat(41) }).success).toBe(false);
    expect(TakeoverSchema.safeParse({ ...base, accent: "neon" }).success).toBe(false);
  });
});
