import { describe, expect, it } from "vitest";
import { average, bucketByDay, dayKeysEnding, niceMax, percent, shortDayLabel, successRate } from "@/server/domain/analytics";

describe("dayKeysEnding", () => {
  it("returns the last n days, oldest first", () => {
    expect(dayKeysEnding("2026-11-17", 3)).toEqual(["2026-11-15", "2026-11-16", "2026-11-17"]);
  });
  it("crosses month boundaries", () => {
    expect(dayKeysEnding("2026-12-01", 3)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01"]);
  });
});

describe("bucketByDay", () => {
  const keys = ["2026-11-15", "2026-11-16", "2026-11-17"];

  it("counts per India calendar day", () => {
    const dates = [
      new Date("2026-11-15T20:00:00Z"), // 16 Nov 01:30 in India
      new Date("2026-11-16T05:00:00Z"),
      new Date("2026-11-17T10:00:00Z"),
    ];
    expect(bucketByDay(dates, keys)).toEqual([0, 2, 1]);
  });

  it("ignores dates outside the range", () => {
    expect(bucketByDay([new Date("2026-10-01T00:00:00Z"), new Date("2026-12-01T00:00:00Z")], keys)).toEqual([0, 0, 0]);
  });
});

describe("rates and averages", () => {
  it("computes success rate to one decimal, or null with no attempts", () => {
    expect(successRate(9, 1)).toBe(90);
    expect(successRate(2, 1)).toBe(66.7);
    expect(successRate(0, 0)).toBeNull();
    expect(successRate(0, 3)).toBe(0);
  });
  it("computes percent safely", () => {
    expect(percent(5, 8)).toBe(63);
    expect(percent(0, 0)).toBeNull();
  });
  it("computes averages", () => {
    expect(average([2, 4])).toBe(3);
    expect(average([])).toBeNull();
  });
});

describe("chart helpers", () => {
  it("rounds chart maximums up to a tidy number", () => {
    expect(niceMax(0)).toBe(1);
    expect(niceMax(1)).toBe(1);
    expect(niceMax(3)).toBe(5);
    expect(niceMax(7)).toBe(10);
    expect(niceMax(12)).toBe(20);
    expect(niceMax(130)).toBe(200);
  });
  it("labels days", () => {
    expect(shortDayLabel("2026-11-05")).toBe("5 Nov");
    expect(shortDayLabel("2026-01-31")).toBe("31 Jan");
  });
});
