import { describe, expect, it } from "vitest";
import { addMonthsISO, monthWindow, monthsLabel, monthsaryState } from "@/lib/monthsary";

describe("monthsary", () => {
  it("adds months, clamping to the month's last day", () => {
    expect(addMonthsISO("2026-11-01", 1)).toBe("2026-12-01");
    expect(addMonthsISO("2026-11-01", 2)).toBe("2027-01-01");
    expect(addMonthsISO("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonthsISO("2027-01-31", 2)).toBe("2027-03-31");
    expect(addMonthsISO("2028-01-31", 1)).toBe("2028-02-29");
  });

  it("counts completed months and the day itself", () => {
    expect(monthsaryState("2026-11-01", "2026-11-20")).toMatchObject({
      months: 0,
      lastDate: null,
      next: { n: 1, date: "2026-12-01", daysUntil: 11 },
    });
    expect(monthsaryState("2026-11-01", "2026-12-01")).toMatchObject({
      months: 1,
      lastDate: "2026-12-01",
      daysSince: 0,
    });
    expect(monthsaryState("2026-11-01", "2026-12-02").daysSince).toBe(1);
    expect(monthsaryState("2026-11-01", "2027-11-01").months).toBe(12);
  });

  it("windows and labels", () => {
    expect(monthWindow("2026-11-01", 1)).toEqual({ from: "2026-11-01", to: "2026-12-01" });
    expect(monthsLabel(1)).toBe("1 bulan");
    expect(monthsLabel(12)).toBe("1 tahun");
    expect(monthsLabel(14)).toBe("1 tahun 2 bulan");
  });
});
