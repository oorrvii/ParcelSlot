import { describe, expect, it } from "vitest";
import { BOOKING_CUTOFF_MINUTES, dateKey, isPastCutoff, slotStartInstant } from "@/server/domain/slot-rules";
import { todayDateIST } from "@/lib/format";

describe("slotStartInstant", () => {
  it("converts a date-only slot and India-local start time into an exact instant", () => {
    const start = slotStartInstant(new Date("2026-11-17T00:00:00Z"), "11:00");
    expect(start.toISOString()).toBe("2026-11-17T05:30:00.000Z");
  });

  it("handles evening windows", () => {
    expect(slotStartInstant(new Date("2026-11-17T00:00:00Z"), "18:00").toISOString()).toBe("2026-11-17T12:30:00.000Z");
  });
});

describe("isPastCutoff", () => {
  const start = new Date("2026-11-17T12:00:00Z");

  it("is open well before the cutoff", () => {
    expect(isPastCutoff(start, new Date("2026-11-17T09:00:00Z"))).toBe(false);
  });

  it("closes exactly at the cutoff and afterwards", () => {
    expect(BOOKING_CUTOFF_MINUTES).toBe(120);
    expect(isPastCutoff(start, new Date("2026-11-17T10:00:00Z"))).toBe(true);
    expect(isPastCutoff(start, new Date("2026-11-17T11:30:00Z"))).toBe(true);
    expect(isPastCutoff(start, new Date("2026-11-17T13:00:00Z"))).toBe(true);
  });

  it("treats an unreadable start time as closed", () => {
    expect(isPastCutoff(new Date("not a date"), new Date())).toBe(true);
  });

  it("supports a custom cutoff", () => {
    expect(isPastCutoff(start, new Date("2026-11-17T11:00:00Z"), 30)).toBe(false);
  });
});

describe("date helpers", () => {
  it("dateKey returns the YYYY-MM-DD of a date-only value", () => {
    expect(dateKey(new Date("2026-11-17T00:00:00Z"))).toBe("2026-11-17");
  });

  it("todayDateIST uses the India calendar day", () => {
    // 20:00 UTC on the 15th is already the 16th in India
    expect(todayDateIST(new Date("2026-11-15T20:00:00Z")).toISOString()).toBe("2026-11-16T00:00:00.000Z");
    expect(todayDateIST(new Date("2026-11-15T10:00:00Z")).toISOString()).toBe("2026-11-15T00:00:00.000Z");
  });
});
