import { describe, expect, it } from "vitest";
import { cleanCaption, groupByDay, isOwnGlimpsePath, newestFirst, newestUnseen } from "./logic";

const g = (id: string, created_at: string, o: Partial<{ s: string; r: string; seen: string | null }> = {}) => ({
  id,
  created_at,
  sender_id: o.s ?? "a",
  recipient_id: o.r ?? "b",
  seen_at: o.seen ?? null,
});

describe("glimpse logic", () => {
  it("cleans captions", () => {
    expect(cleanCaption("  hai   kamu ")).toEqual({ caption: "hai kamu" });
    expect(cleanCaption("   ")).toEqual({ caption: null });
    expect(cleanCaption(null)).toEqual({ caption: null });
    expect(cleanCaption("x".repeat(81))).toHaveProperty("error");
    expect(cleanCaption("x".repeat(80))).toEqual({ caption: "x".repeat(80) });
  });

  it("only accepts the sender's own glimpse folder", () => {
    expect(isOwnGlimpsePath("s/u/glimpse/1.jpg", "s", "u")).toBe(true);
    expect(isOwnGlimpsePath("s/other/glimpse/1.jpg", "s", "u")).toBe(false);
    expect(isOwnGlimpsePath("s/u/stay/1.jpg", "s", "u")).toBe(false);
    expect(isOwnGlimpsePath("s/u/glimpse/../../x/u/glimpse/1.jpg", "s", "u")).toBe(false);
  });

  it("orders newest first and finds the newest unseen for me", () => {
    const rows = [
      g("1", "2026-12-01T10:00:00Z"),
      g("2", "2026-12-02T10:00:00Z", { seen: "2026-12-02T11:00:00Z" }),
      g("3", "2026-12-01T12:00:00Z"),
      g("4", "2026-12-03T10:00:00Z", { s: "b", r: "a" }),
    ];
    expect(newestFirst(rows).map((r) => r.id)).toEqual(["4", "2", "3", "1"]);
    expect(newestUnseen(rows, "b")?.id).toBe("3");
    expect(newestUnseen(rows, "a")?.id).toBe("4");
    expect(newestUnseen([], "a")).toBeNull();
  });

  it("groups by the viewer's local day", () => {
    const rows = [g("1", "2026-12-01T16:30:00Z"), g("2", "2026-12-01T18:00:00Z"), g("3", "2026-12-01T01:00:00Z")];
    // Jakarta is UTC+7: 18:00Z → 2 Dec, 16:30Z → 1 Dec 23:30, 01:00Z → 1 Dec.
    expect(groupByDay(rows, "Asia/Jakarta")).toEqual([
      { day: "2026-12-02", items: [rows[1]] },
      { day: "2026-12-01", items: [rows[0], rows[2]] },
    ]);
  });
});
