import { describe, expect, it } from "vitest";
import {
  homeWrapped,
  isQuoteOf,
  monthsIn,
  openableYears,
  resumePage,
  tally,
  topCounts,
  wrappedPhase,
  yearWindow,
  type Sources,
} from "./logic";

describe("schedule", () => {
  it("opens on 25 Dec, stays live through 31 Dec, final from 1 Jan", () => {
    expect(wrappedPhase(2026, "2026-12-24")).toBe("upcoming");
    expect(wrappedPhase(2026, "2026-12-25")).toBe("live");
    expect(wrappedPhase(2026, "2026-12-31")).toBe("live");
    expect(wrappedPhase(2026, "2027-01-01")).toBe("final");
  });

  it("windows the year half-open from the day we started", () => {
    expect(yearWindow(2026, "2026-11-01")).toEqual({ from: "2026-11-01", to: "2027-01-01" });
    expect(yearWindow(2027, "2026-11-01")).toEqual({ from: "2027-01-01", to: "2028-01-01" });
    expect(yearWindow(2025, "2026-11-01")).toBeNull();
  });

  it("lists only editions that are open, newest first", () => {
    expect(openableYears("2026-11-01", "2026-12-20")).toEqual([]);
    expect(openableYears("2026-11-01", "2026-12-25")).toEqual([2026]);
    expect(openableYears("2026-11-01", "2028-06-01")).toEqual([2027, 2026]);
  });

  it("home card: teaser in December, live from the 25th, final early January", () => {
    expect(homeWrapped("2026-11-30", "2026-11-01")).toBeNull();
    expect(homeWrapped("2026-12-20", "2026-11-01")).toEqual({ kind: "teaser", year: 2026, daysUntil: 5 });
    expect(homeWrapped("2026-12-31", "2026-11-01")).toEqual({ kind: "live", year: 2026 });
    expect(homeWrapped("2027-01-03", "2026-11-01")).toEqual({ kind: "final", year: 2026 });
    expect(homeWrapped("2027-01-20", "2026-11-01")).toBeNull();
    expect(homeWrapped("2026-01-05", "2026-11-01")).toBeNull();
  });

  it("months touched by a window", () => {
    expect(monthsIn("2026-11-01", "2027-01-01")).toEqual(["2026-11", "2026-12"]);
    expect(monthsIn("2027-01-01", "2028-01-01")).toHaveLength(12);
  });
});

describe("tally", () => {
  const A = "a";
  const B = "b";
  const empty = (): Sources => ({
    letters: [],
    memories: [],
    photos: [],
    glimpses: [],
    ratings: [],
    activities: [],
    watch: [],
    photobooth: [],
    songs: [],
    presence: [],
  });

  it("counts only inside the window, includes 31 Dec, excludes 1 Jan", () => {
    const src = empty();
    src.letters = [
      { by: A, date: "2026-10-31" },
      { by: A, date: "2026-11-01" },
      { by: B, date: "2026-12-31" },
      { by: B, date: "2027-01-01" },
    ];
    const s = tally(src, [A, B], "2026-11-01", "2027-01-01");
    expect(s.stats.letters).toBe(2);
    expect(s.people[A].letters).toBe(1);
    expect(s.people[B].letters).toBe(1);
    expect(s.months.map((m) => m.counts.letters)).toEqual([1, 1]);
  });

  it("a day counts only when both showed up", () => {
    const src = empty();
    src.presence = [
      { by: A, date: "2026-12-01" },
      { by: B, date: "2026-12-01" },
      { by: A, date: "2026-12-02" },
      { by: "stranger", date: "2026-12-02" },
    ];
    const s = tally(src, [A, B], "2026-11-01", "2027-01-01");
    expect(s.stats.days).toBe(1);
    expect(s.months[1].counts.days).toBe(1);
  });

  it("shared things count for us, not for a person", () => {
    const src = empty();
    src.watch = [{ by: null, date: "2026-12-10" }];
    const s = tally(src, [A, B], "2026-11-01", "2027-01-01");
    expect(s.stats.watch).toBe(1);
    expect(Object.values(s.people[A]).every((n) => n === 0)).toBe(true);
  });
});

describe("details", () => {
  it("topCounts groups case-insensitively, ties keep first-seen order", () => {
    expect(topCounts(["Pelangi", "kekal", "pelangi ", null, "Kekal", "Remaja"], 2)).toEqual([
      { label: "Pelangi", count: 2 },
      { label: "kekal", count: 2 },
    ]);
  });

  it("a quote must come from its source", () => {
    expect(isQuoteOf("aku  pulang", "Hari ini aku pulang lebih cepat.")).toBe(true);
    expect(isQuoteOf("aku pergi", "Hari ini aku pulang.")).toBe(false);
    expect(isQuoteOf("ak", "ak")).toBe(false);
  });

  it("resume where you left off, from the top once finished", () => {
    expect(resumePage(4, false)).toBe(4);
    expect(resumePage(4, true)).toBe(0);
    expect(resumePage(99, false)).toBe(11);
    expect(resumePage(null, false)).toBe(0);
  });
});
