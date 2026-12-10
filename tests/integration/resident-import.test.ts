/**
 * Runs against your real (seeded) database. Creates a temporary society and removes it afterwards.
 */
import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import type { AuthContext } from "@/lib/auth/types";
import type { ImportRow } from "@/lib/validation/import";
import { authenticate } from "@/server/services/auth";
import { createSociety } from "@/server/services/platform";
import { importResidents } from "@/server/services/resident-import";
import { ctxFor, ctxForMembership } from "../helpers/ctx";
import { deleteSocieties } from "../helpers/cleanup";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

const tag = Date.now();
const emails: string[] = [];
let societyId: string;
let admin: AuthContext;
let desk: AuthContext;
let resident: AuthContext;
let runner: AuthContext;
let cedarResidentsBefore: number;

const row = (n: number, over: Partial<ImportRow> = {}): ImportRow => {
  const email = `imp${n}-${tag}@example.test`;
  emails.push(email);
  return { name: `Import Person ${n}`, email, building: "A", flatNumber: String(100 + n), ...over };
};

beforeAll(async () => {
  desk = await ctxFor("desk@cedarheights.demo", "RECEIVING_STAFF");
  resident = await ctxFor("resident03@cedarheights.demo", "RESIDENT");
  runner = await ctxFor("runner1@cedarheights.demo", "RUNNER");
  cedarResidentsBefore = await db.societyMembership.count({ where: { societyId: desk.societyId, role: "RESIDENT" } });

  const owner = await db.user.create({
    data: { name: "Import Owner", email: `imp-owner-${tag}@example.test`, passwordHash: await bcrypt.hash("Owner#Pass123", 10), isPlatformOwner: true },
  });
  emails.push(owner.email);
  const adminEmail = `imp-admin-${tag}@example.test`;
  emails.push(adminEmail);
  ({ societyId } = await createSociety({ userId: owner.id }, { name: `Import Test ${tag}`, adminName: "Import Admin", adminEmail, adminPassword: "Temp#Pass1234", createWindows: false }));
  admin = await ctxForMembership((await db.societyMembership.findFirstOrThrow({ where: { societyId } })).id);
});

afterAll(async () => {
  await deleteSocieties([societyId]);
  await db.user.deleteMany({ where: { email: { in: emails } } });
  await db.$disconnect();
});

describe("importResidents", () => {
  it("creates buildings, flats, accounts and memberships, with working temporary passwords", async () => {
    const rows = [row(1, { phone: "9876543210" }), row(2), row(3, { building: "B", flatNumber: "201" })];
    const { created, skipped } = await importResidents(admin, rows);

    expect(skipped).toEqual([]);
    expect(created).toHaveLength(3);
    expect(created.map((c) => c.flatLabel).sort()).toEqual(["A-101", "A-102", "B-201"]);

    expect((await db.building.findMany({ where: { societyId } })).map((b) => b.name).sort()).toEqual(["A", "B"]);
    expect(await db.flat.count({ where: { societyId } })).toBe(3);

    const memberships = await db.societyMembership.findMany({ where: { societyId, role: "RESIDENT" }, include: { user: true, flat: true } });
    expect(memberships).toHaveLength(3);
    expect(memberships.every((m) => m.isActive && m.flat !== null)).toBe(true);
    expect(memberships.find((m) => m.user.email === rows[0]!.email)?.user.phone).toBe("9876543210");

    for (const c of created) {
      expect(c.tempPassword).toHaveLength(10);
      const user = await db.user.findUniqueOrThrow({ where: { email: c.email } });
      expect(user.passwordHash).not.toContain(c.tempPassword);
      expect(await authenticate(c.email, c.tempPassword)).toMatchObject({ ok: true, role: "RESIDENT" });
    }

    const audit = await db.auditLog.findFirstOrThrow({ where: { societyId, action: "RESIDENTS_IMPORTED" } });
    expect(audit.metadata).toMatchObject({ created: 3, skipped: 0 });
  });

  it("skips people who already have an account, so importing twice changes nothing", async () => {
    const before = await db.societyMembership.count({ where: { societyId } });
    const again: ImportRow[] = [1, 2, 3].map((n) => ({ name: `Import Person ${n}`, email: `imp${n}-${tag}@example.test`, building: "A", flatNumber: String(100 + n) }));
    const { created, skipped } = await importResidents(admin, again);
    expect(created).toEqual([]);
    expect(skipped).toHaveLength(3);
    expect(await db.societyMembership.count({ where: { societyId } })).toBe(before);
  });

  it("skips an email that already belongs to another society", async () => {
    const { created, skipped } = await importResidents(admin, [{ name: "Existing Person", email: "resident01@cedarheights.demo", building: "A", flatNumber: "999" }]);
    expect(created).toEqual([]);
    expect(skipped[0]?.email).toBe("resident01@cedarheights.demo");
    expect(await db.societyMembership.count({ where: { societyId, user: { email: "resident01@cedarheights.demo" } } })).toBe(0);
  });

  it("matches building names regardless of capitalisation instead of creating a duplicate", async () => {
    const r = row(4, { building: "a", flatNumber: "103" });
    const { created } = await importResidents(admin, [r]);
    expect(created[0]?.flatLabel).toBe("A-103");
    expect(await db.building.count({ where: { societyId } })).toBe(2);
  });

  it("rejects empty and oversized imports", async () => {
    await expect(importResidents(admin, [])).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    const tooMany: ImportRow[] = Array.from({ length: 301 }, (_, i) => ({ name: `P ${i}`, email: `many${i}-${tag}@example.test`, building: "A", flatNumber: String(i) }));
    await expect(importResidents(admin, tooMany)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("only a society admin can import", async () => {
    const r: ImportRow[] = [{ name: "Nope Person", email: `nope-${tag}@example.test`, building: "A", flatNumber: "1" }];
    await expect(importResidents(desk, r)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(importResidents(resident, r)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(importResidents(runner, r)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await db.user.count({ where: { email: r[0]!.email } })).toBe(0);
  });

  it("never touches another society's data", async () => {
    expect(await db.societyMembership.count({ where: { societyId: desk.societyId, role: "RESIDENT" } })).toBe(cedarResidentsBefore);
  });
});
