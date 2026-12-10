import { describe, expect, it } from "vitest";
import type { ParcelStatus } from "@prisma/client";
import { allowedTransitions, assertTransition, canTransition } from "@/server/domain/parcel-status";

const ALL: ParcelStatus[] = ["RECEIVED_AT_DESK", "SCHEDULED", "ASSIGNED", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED", "ON_HOLD"];

describe("parcel status transitions", () => {
  it("allows the normal delivery path", () => {
    expect(canTransition("RECEIVED_AT_DESK", "SCHEDULED")).toBe(true);
    expect(canTransition("SCHEDULED", "ASSIGNED")).toBe(true);
    expect(canTransition("ASSIGNED", "OUT_FOR_DELIVERY")).toBe(true);
    expect(canTransition("OUT_FOR_DELIVERY", "DELIVERED")).toBe(true);
  });

  it("allows hold and release only around the desk state", () => {
    expect(canTransition("RECEIVED_AT_DESK", "ON_HOLD")).toBe(true);
    expect(canTransition("ON_HOLD", "RECEIVED_AT_DESK")).toBe(true);
    expect(canTransition("SCHEDULED", "ON_HOLD")).toBe(false);
    expect(canTransition("OUT_FOR_DELIVERY", "ON_HOLD")).toBe(false);
  });

  it("allows a failed parcel to be rebooked", () => {
    expect(canTransition("OUT_FOR_DELIVERY", "FAILED")).toBe(true);
    expect(canTransition("FAILED", "SCHEDULED")).toBe(true);
  });

  it("treats DELIVERED as terminal", () => {
    expect(allowedTransitions("DELIVERED")).toEqual([]);
    for (const to of ALL) expect(canTransition("DELIVERED", to)).toBe(false);
  });

  it("does not allow skipping steps", () => {
    expect(canTransition("RECEIVED_AT_DESK", "DELIVERED")).toBe(false);
    expect(canTransition("SCHEDULED", "DELIVERED")).toBe(false);
    expect(canTransition("ASSIGNED", "DELIVERED")).toBe(false);
  });

  it("never allows a status to transition to itself", () => {
    for (const s of ALL) expect(canTransition(s, s)).toBe(false);
  });

  it("assertTransition throws INVALID_STATUS_TRANSITION", () => {
    expect(() => assertTransition("RECEIVED_AT_DESK", "DELIVERED")).toThrowError();
    try {
      assertTransition("RECEIVED_AT_DESK", "DELIVERED");
    } catch (e) {
      expect((e as { code?: string }).code).toBe("INVALID_STATUS_TRANSITION");
    }
    expect(() => assertTransition("RECEIVED_AT_DESK", "SCHEDULED")).not.toThrow();
  });
});
