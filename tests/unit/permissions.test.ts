import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { assertCan, can } from "@/lib/permissions";

describe("permissions", () => {
  it("residents can read and schedule only their own parcels", () => {
    expect(can("RESIDENT", "parcel:read:own")).toBe(true);
    expect(can("RESIDENT", "parcel:schedule:own")).toBe(true);
    expect(can("RESIDENT", "parcel:read:society")).toBe(false);
    expect(can("RESIDENT", "parcel:intake")).toBe(false);
    expect(can("RESIDENT", "delivery:assign")).toBe(false);
    expect(can("RESIDENT", "delivery:complete:otp")).toBe(false);
  });

  it("receiving staff can intake but cannot complete deliveries or assign runners", () => {
    expect(can("RECEIVING_STAFF", "parcel:intake")).toBe(true);
    expect(can("RECEIVING_STAFF", "parcel:read:society")).toBe(true);
    expect(can("RECEIVING_STAFF", "delivery:complete:otp")).toBe(false);
    expect(can("RECEIVING_STAFF", "delivery:assign")).toBe(false);
  });

  it("runners can run assigned deliveries but cannot read the whole society", () => {
    expect(can("RUNNER", "delivery:run:assigned")).toBe(true);
    expect(can("RUNNER", "delivery:complete:otp")).toBe(true);
    expect(can("RUNNER", "parcel:read:society")).toBe(false);
    expect(can("RUNNER", "parcel:intake")).toBe(false);
  });

  it("society admins can manage the society, slots and assignments", () => {
    expect(can("SOCIETY_ADMIN", "society:manage")).toBe(true);
    expect(can("SOCIETY_ADMIN", "slots:manage")).toBe(true);
    expect(can("SOCIETY_ADMIN", "delivery:assign")).toBe(true);
    expect(can("SOCIETY_ADMIN", "reports:read")).toBe(true);
    expect(can("SOCIETY_ADMIN", "delivery:complete:otp")).toBe(false);
  });

  it("assertCan throws a FORBIDDEN AppError when not permitted", () => {
    expect(() => assertCan("RESIDENT", "parcel:intake")).toThrow(AppError);
    try {
      assertCan("RESIDENT", "parcel:intake");
    } catch (e) {
      expect((e as AppError).code).toBe("FORBIDDEN");
    }
    expect(() => assertCan("RECEIVING_STAFF", "parcel:intake")).not.toThrow();
  });
});
