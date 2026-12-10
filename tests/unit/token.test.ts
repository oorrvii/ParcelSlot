import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { signSessionToken, verifySessionToken } from "@/lib/auth/token";

const ORIGINAL = process.env.AUTH_SECRET;

describe("session tokens", () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = "unit-test-secret-at-least-16-chars";
  });
  afterEach(() => {
    process.env.AUTH_SECRET = ORIGINAL;
  });

  it("round-trips a valid token", async () => {
    const token = await signSessionToken({ userId: "u1", membershipId: "m1" });
    expect(await verifySessionToken(token)).toEqual({ userId: "u1", membershipId: "m1" });
  });

  it("rejects a tampered token", async () => {
    const token = await signSessionToken({ userId: "u1", membershipId: "m1" });
    const tampered = token.slice(0, -2) + (token.endsWith("aa") ? "bb" : "aa");
    expect(await verifySessionToken(tampered)).toBeNull();
  });

  it("rejects a token signed with a different secret", async () => {
    const token = await signSessionToken({ userId: "u1", membershipId: "m1" });
    process.env.AUTH_SECRET = "a-completely-different-secret-value";
    expect(await verifySessionToken(token)).toBeNull();
  });

  it("rejects garbage", async () => {
    expect(await verifySessionToken("not-a-jwt")).toBeNull();
  });

  it("refuses to run without a usable AUTH_SECRET", async () => {
    process.env.AUTH_SECRET = "replace-me";
    await expect(signSessionToken({ userId: "u1", membershipId: "m1" })).rejects.toThrow(/AUTH_SECRET/);
  });
});
