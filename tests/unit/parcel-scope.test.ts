import { describe, expect, it } from "vitest";
import { parcelScope } from "@/server/policies/parcel-scope";

const base = { societyId: "soc-1", membershipId: "mem-1", userId: "user-1" };

describe("parcelScope", () => {
  it("scopes staff and admins to their society only", () => {
    expect(parcelScope({ ...base, role: "RECEIVING_STAFF" })).toEqual({ societyId: "soc-1" });
    expect(parcelScope({ ...base, role: "SOCIETY_ADMIN" })).toEqual({ societyId: "soc-1" });
  });

  it("scopes residents to their own membership within their society", () => {
    expect(parcelScope({ ...base, role: "RESIDENT" })).toEqual({
      societyId: "soc-1",
      residentMembershipId: "mem-1",
    });
  });

  it("scopes runners to parcels they are assigned", () => {
    expect(parcelScope({ ...base, role: "RUNNER" })).toEqual({
      societyId: "soc-1",
      assignments: { some: { societyId: "soc-1", runnerUserId: "user-1" } },
    });
  });
});
