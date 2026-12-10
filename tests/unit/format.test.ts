import { describe, expect, it } from "vitest";
import {
  eventLabel,
  formatFlatLabel,
  formatParcelCode,
  formatWindow,
  initials,
  nextStepText,
  startOfMonthIST,
  startOfTodayIST,
} from "@/lib/format";

describe("format helpers", () => {
  it("builds a short parcel code", () => {
    expect(formatParcelCode("3f2a9c1e-1111-2222-3333-444455556666")).toBe("PS-3F2A9C1E");
  });

  it("formats flat labels", () => {
    expect(formatFlatLabel("A", "101")).toBe("A-101");
  });

  it("formats delivery windows in 12-hour time", () => {
    expect(formatWindow("11:00", "13:00")).toBe("11:00 am – 1:00 pm");
    expect(formatWindow("09:00", "11:00")).toBe("9:00 am – 11:00 am");
    expect(formatWindow("18:00", "20:00")).toBe("6:00 pm – 8:00 pm");
  });

  it("computes initials", () => {
    expect(initials("Aarav Mehta")).toBe("AM");
    expect(initials("Madonna")).toBe("M");
  });

  it("computes IST day and month starts", () => {
    // 2026-11-15 20:00 UTC is already 16 Nov 01:30 in India
    const now = new Date("2026-11-15T20:00:00Z");
    expect(startOfTodayIST(now).toISOString()).toBe("2026-11-15T18:30:00.000Z");
    expect(startOfMonthIST(now).toISOString()).toBe("2026-10-31T18:30:00.000Z");
  });

  it("labels events and falls back for unknown ones", () => {
    expect(eventLabel("SLOT_BOOKED")).toBe("Delivery time chosen");
    expect(eventLabel("SOMETHING_NEW")).toBe("something new");
  });

  it("describes the next step for each status", () => {
    expect(nextStepText("RECEIVED_AT_DESK")).toBe("Needs a delivery time");
    expect(nextStepText("DELIVERED")).toBe("Completed");
  });
});
