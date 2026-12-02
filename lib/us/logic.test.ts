import { describe, expect, it } from "vitest";
import { cardShape, filterSort, groupByYearMonth, memoryStats, neighbors } from "./logic";

const m = (id: string, date: string | null, photos = 0, title = id, description: string | null = null) => ({
  id,
  title,
  description,
  memory_date: date,
  media: Array.from({ length: photos }, () => ({ type: "image" })),
});

const list = [
  m("c", "2026-10-02", 1),
  m("u1", null),
  m("a", "2025-12-31", 3),
  m("b", "2026-10-01"),
  m("u2", null, 0, "someday", "pantai"),
];

describe("groupByYearMonth", () => {
  it("buckets by year then month, ascending, undated apart", () => {
    const { years, undated } = groupByYearMonth(list);
    expect(years.map((y) => y.year)).toEqual([2025, 2026]);
    expect(years[1].months).toEqual([{ month: 10, items: [list[3], list[0]] }]);
    expect(undated.map((x) => x.id)).toEqual(["u1", "u2"]);
  });
  it("handles empty", () => {
    expect(groupByYearMonth([])).toEqual({ years: [], undated: [] });
  });
});

describe("neighbors", () => {
  it("follows the timeline order, undated last", () => {
    expect(neighbors(list, "a")).toEqual({ prev: null, next: list[3] });
    expect(neighbors(list, "c")).toEqual({ prev: list[3], next: list[1] });
    expect(neighbors(list, "u2").next).toBeNull();
    expect(neighbors(list, "nope")).toEqual({ prev: null, next: null });
  });
});

describe("cardShape + stats", () => {
  it("derives shape from what exists", () => {
    expect(cardShape(list[2])).toBe("multi");
    expect(cardShape(list[0])).toBe("single");
    expect(cardShape(list[1])).toBe("text");
  });
  it("counts real numbers", () => {
    expect(memoryStats(list)).toEqual({ memories: 5, photos: 4, firstDate: "2025-12-31" });
    expect(memoryStats([]).firstDate).toBeNull();
  });
});

describe("filterSort", () => {
  it("searches title + description, case-insensitive", () => {
    expect(filterSort(list, "PANTAI", "newest").map((x) => x.id)).toEqual(["u2"]);
  });
  it("newest keeps undated last", () => {
    expect(filterSort(list, "", "newest").map((x) => x.id)).toEqual(["c", "b", "a", "u1", "u2"]);
    expect(filterSort(list, "", "oldest").map((x) => x.id)).toEqual(["a", "b", "c", "u1", "u2"]);
  });
});
