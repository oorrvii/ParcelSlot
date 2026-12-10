import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { signSessionToken, verifySessionToken } from "@/lib/auth/token";
import { createSocietySchema, societyActiveSchema, societyAdminResetSchema } from "@/lib/validation/platform";
import { defaultWindowRows } from "@/server/domain/default-windows";
import { slugify } from "@/server/domain/slug";
import { generateTempPassword } from "@/server/domain/temp-password";

describe("slugify", () => {
  it("makes tidy lowercase slugs", () => {
    expect(slugify("Maple Residency")).toBe("maple-residency");
    expect(slugify("  Café #1!! ")).toBe("cafe-1");
    expect(slugify("---")).toBe("");
    expect(slugify("A".repeat(100)).length).toBeLessThanOrEqual(60);
  });
});

describe("generateTempPassword", () => {
  it("makes passwords of the right length from readable characters only", () => {
    const p = generateTempPassword();
    expect(p).toHaveLength(10);
    expect(p).toMatch(/^[A-HJ-NP-Za-km-z2-9]+$/);
    expect(generateTempPassword(14)).toHaveLength(14);
  });
  it("does not repeat", () => {
    expect(new Set(Array.from({ length: 50 }, () => generateTempPassword())).size).toBe(50);
  });
});

describe("defaultWindowRows", () => {
  it("creates four windows a day for the requested days, oldest first", () => {
    const rows = defaultWindowRows("soc-1", 8, 3);
    expect(rows).toHaveLength(12);
    expect(rows.every((r) => r.societyId === "soc-1" && r.capacity === 8)).toBe(true);
    expect(rows[0]?.startTime).toBe("09:00");
    expect(rows[3]?.endTime).toBe("20:00");
    expect(rows[4]!.date.getTime() - rows[0]!.date.getTime()).toBe(86_400_000);
  });
});

describe("platform schemas", () => {
  const ok = { name: "Maple Residency", address: "", adminName: "Asha Rao", adminEmail: " ASHA@Example.com ", adminPassword: "longenough1", createWindows: true };

  it("accepts a valid society and normalises the admin email", () => {
    const r = createSocietySchema.safeParse(ok);
    expect(r.success && r.data.adminEmail).toBe("asha@example.com");
    expect(r.success && r.data.address).toBeUndefined();
  });
  it("rejects short names and weak passwords", () => {
    expect(createSocietySchema.safeParse({ ...ok, name: "A" }).success).toBe(false);
    expect(createSocietySchema.safeParse({ ...ok, adminPassword: "short" }).success).toBe(false);
    expect(createSocietySchema.safeParse({ ...ok, adminEmail: "nope" }).success).toBe(false);
  });
  it("parses the activate flag and admin reset", () => {
    const id = "3f2a9c1e-5b7d-4e8a-9c3b-1a2b3c4d5e6f";
    expect(societyActiveSchema.safeParse({ societyId: id, active: "false" })).toMatchObject({ success: true, data: { active: false } });
    expect(societyAdminResetSchema.safeParse({ membershipId: id, password: "longenough1" }).success).toBe(true);
    expect(societyAdminResetSchema.safeParse({ membershipId: id, password: "short" }).success).toBe(false);
  });
});

describe("session token without a society", () => {
  const ORIGINAL = process.env.AUTH_SECRET;
  beforeEach(() => {
    process.env.AUTH_SECRET = "unit-test-secret-at-least-16-chars";
  });
  afterEach(() => {
    process.env.AUTH_SECRET = ORIGINAL;
  });

  it("round-trips a platform owner who has no membership", async () => {
    const token = await signSessionToken({ userId: "u1", membershipId: null });
    expect(await verifySessionToken(token)).toEqual({ userId: "u1", membershipId: null });
  });
});
