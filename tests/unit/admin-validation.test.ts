import { describe, expect, it } from "vitest";
import { activeSchema, addResidentSchema, addTeamSchema, createWindowsSchema, settingsSchema, updateWindowSchema } from "@/lib/validation/admin";
import { firstErrors } from "@/lib/validation/parcel";

describe("settingsSchema", () => {
  const ok = { name: "Cedar Heights", address: "", bookingCutoffMinutes: "120", defaultSlotCapacity: "8" };

  it("accepts valid settings and turns numbers into numbers", () => {
    const r = settingsSchema.safeParse(ok);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.bookingCutoffMinutes).toBe(120);
      expect(r.data.defaultSlotCapacity).toBe(8);
      expect(r.data.address).toBeUndefined();
    }
  });

  it("does not treat an empty cutoff as zero", () => {
    const r = settingsSchema.safeParse({ ...ok, bookingCutoffMinutes: "" });
    expect(r.success).toBe(false);
    if (!r.success) expect(firstErrors(r.error).bookingCutoffMinutes).toMatch(/whole number/);
  });

  it("rejects out-of-range and non-numeric values", () => {
    expect(settingsSchema.safeParse({ ...ok, defaultSlotCapacity: "0" }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...ok, defaultSlotCapacity: "101" }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...ok, bookingCutoffMinutes: "-5" }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...ok, bookingCutoffMinutes: "2h" }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...ok, bookingCutoffMinutes: "10081" }).success).toBe(false);
  });
});

describe("createWindowsSchema", () => {
  const ok = { fromDate: "2026-11-20", toDate: "2026-11-22", startTime: "09:00", endTime: "11:00", capacity: "8" };

  it("accepts a valid range", () => {
    expect(createWindowsSchema.safeParse(ok).success).toBe(true);
  });
  it("requires the end after the start and a sensible range", () => {
    const bad = createWindowsSchema.safeParse({ ...ok, endTime: "09:00" });
    expect(bad.success).toBe(false);
    if (!bad.success) expect(firstErrors(bad.error).endTime).toMatch(/after the start/);
    expect(createWindowsSchema.safeParse({ ...ok, toDate: "2026-11-19" }).success).toBe(false);
    expect(createWindowsSchema.safeParse({ ...ok, toDate: "2026-12-30" }).success).toBe(false);
  });
  it("rejects malformed times and dates", () => {
    expect(createWindowsSchema.safeParse({ ...ok, startTime: "9am" }).success).toBe(false);
    expect(createWindowsSchema.safeParse({ ...ok, fromDate: "20/11/2026" }).success).toBe(false);
  });
});

describe("updateWindowSchema", () => {
  it("parses capacity and the active flag", () => {
    const r = updateWindowSchema.safeParse({ slotId: "3f2a9c1e-5b7d-4e8a-9c3b-1a2b3c4d5e6f", capacity: "12", isActive: true });
    expect(r.success && r.data.capacity).toBe(12);
  });
});

describe("people schemas", () => {
  const person = { name: "Asha Rao", email: " Asha@Example.COM ", phone: "", password: "longenough1" };

  it("normalises the email and requires a strong-enough password", () => {
    const r = addResidentSchema.safeParse({ ...person, building: "A", flatNumber: "304" });
    expect(r.success && r.data.email).toBe("asha@example.com");
    expect(addResidentSchema.safeParse({ ...person, password: "short", building: "A", flatNumber: "304" }).success).toBe(false);
  });

  it("validates the flat number and phone", () => {
    expect(addResidentSchema.safeParse({ ...person, building: "A", flatNumber: "30 4" }).success).toBe(false);
    expect(addResidentSchema.safeParse({ ...person, phone: "abc", building: "A", flatNumber: "304" }).success).toBe(false);
    expect(addResidentSchema.safeParse({ ...person, phone: "98765 43210", building: "A", flatNumber: "304" }).success).toBe(true);
  });

  it("only allows staff or runner roles for the team (never admin)", () => {
    expect(addTeamSchema.safeParse({ ...person, role: "RUNNER" }).success).toBe(true);
    expect(addTeamSchema.safeParse({ ...person, role: "RECEIVING_STAFF" }).success).toBe(true);
    expect(addTeamSchema.safeParse({ ...person, role: "SOCIETY_ADMIN" }).success).toBe(false);
    expect(addTeamSchema.safeParse({ ...person, role: "" }).success).toBe(false);
  });

  it("parses the activate flag", () => {
    const id = "3f2a9c1e-5b7d-4e8a-9c3b-1a2b3c4d5e6f";
    expect(activeSchema.safeParse({ membershipId: id, active: "true" })).toMatchObject({ success: true, data: { active: true } });
    expect(activeSchema.safeParse({ membershipId: id, active: "false" })).toMatchObject({ success: true, data: { active: false } });
    expect(activeSchema.safeParse({ membershipId: id, active: "yes" }).success).toBe(false);
  });
});
