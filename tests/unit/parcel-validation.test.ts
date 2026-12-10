import { describe, expect, it } from "vitest";
import { createParcelSchema, firstErrors, holdSchema } from "@/lib/validation/parcel";

const UUID = "3f2a9c1e-5b7d-4e8a-9c3b-1a2b3c4d5e6f";
const valid = {
  residentMembershipId: UUID,
  carrierName: "BlueKart",
  trackingNumber: "",
  category: "SMALL_PACKAGE",
  storageLocation: "",
  description: "",
};

describe("createParcelSchema", () => {
  it("accepts a minimal valid parcel and turns empty optionals into undefined", () => {
    const r = createParcelSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.trackingNumber).toBeUndefined();
      expect(r.data.storageLocation).toBeUndefined();
      expect(r.data.description).toBeUndefined();
    }
  });

  it("normalises tracking numbers (no spaces, uppercase)", () => {
    const r = createParcelSchema.safeParse({ ...valid, trackingNumber: " ab 12 cd " });
    expect(r.success && r.data.trackingNumber).toBe("AB12CD");
  });

  it("requires a resident chosen from the search results", () => {
    const r = createParcelSchema.safeParse({ ...valid, residentMembershipId: "" });
    expect(r.success).toBe(false);
    if (!r.success) expect(firstErrors(r.error).residentMembershipId).toMatch(/Choose a resident/);
  });

  it("requires a carrier name and a known category", () => {
    const r = createParcelSchema.safeParse({ ...valid, carrierName: " ", category: "HUGE" });
    expect(r.success).toBe(false);
    if (!r.success) {
      const errors = firstErrors(r.error);
      expect(errors.carrierName).toBeDefined();
      expect(errors.category).toBeDefined();
    }
  });

  it("rejects over-long notes", () => {
    const r = createParcelSchema.safeParse({ ...valid, description: "x".repeat(201) });
    expect(r.success).toBe(false);
  });
});

describe("holdSchema", () => {
  it("accepts a parcel id with an optional note", () => {
    expect(holdSchema.safeParse({ parcelId: UUID, note: "" }).success).toBe(true);
    expect(holdSchema.safeParse({ parcelId: "nope", note: "" }).success).toBe(false);
  });
});
