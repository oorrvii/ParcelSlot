import { describe, expect, it } from "vitest";
import { checkEnv } from "@/lib/env";
import { changePasswordSchema, resetPasswordSchema } from "@/lib/validation/account";
import { firstErrors } from "@/lib/validation/parcel";

describe("checkEnv", () => {
  const good = { DATABASE_URL: "postgresql://u:p@host/db", AUTH_SECRET: "a-secret-that-is-long-enough" };

  it("accepts a complete configuration", () => {
    expect(checkEnv(good)).toEqual([]);
  });

  it("reports each missing or weak variable clearly", () => {
    expect(checkEnv({}).join(" ")).toMatch(/DATABASE_URL/);
    expect(checkEnv({}).join(" ")).toMatch(/AUTH_SECRET/);
    expect(checkEnv({ ...good, AUTH_SECRET: "short" })).toHaveLength(1);
    expect(checkEnv({ ...good, AUTH_SECRET: "replace-me" })).toHaveLength(1);
    expect(checkEnv({ AUTH_SECRET: good.AUTH_SECRET })).toHaveLength(1);
  });
});

describe("account schemas", () => {
  it("requires matching, long-enough new passwords", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "old", newPassword: "longenough1", confirmPassword: "longenough1" }).success).toBe(true);

    const mismatch = changePasswordSchema.safeParse({ currentPassword: "old", newPassword: "longenough1", confirmPassword: "different11" });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) expect(firstErrors(mismatch.error).confirmPassword).toMatch(/do not match/);

    expect(changePasswordSchema.safeParse({ currentPassword: "old", newPassword: "short", confirmPassword: "short" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "", newPassword: "longenough1", confirmPassword: "longenough1" }).success).toBe(false);
  });

  it("validates admin password resets", () => {
    const id = "3f2a9c1e-5b7d-4e8a-9c3b-1a2b3c4d5e6f";
    expect(resetPasswordSchema.safeParse({ membershipId: id, password: "longenough1" }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ membershipId: id, password: "short" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ membershipId: "nope", password: "longenough1" }).success).toBe(false);
  });
});
