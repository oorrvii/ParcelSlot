/**
 * Runs against your real (seeded) database. Apply the Phase 8 migration first (see README).
 * Uses its own temporary account, so demo accounts are never locked.
 */
import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import type { AuthContext } from "@/lib/auth/types";
import { MAX_FAILED_LOGINS } from "@/server/domain/lockout";
import { authenticate, changePassword } from "@/server/services/auth";
import { resetPassword } from "@/server/services/people";
import { ctxFor, ctxForMembership } from "../helpers/ctx";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

const tag = Date.now();
const EMAIL = `auth-test-${tag}@example.test`;
const PASSWORD = "Correct#Pass1";

let admin: AuthContext;
let desk: AuthContext;
let resident3: AuthContext;
let userId: string;
let membershipId: string;
let subject: AuthContext;

beforeAll(async () => {
  admin = await ctxFor("admin@cedarheights.demo", "SOCIETY_ADMIN");
  desk = await ctxFor("desk@cedarheights.demo", "RECEIVING_STAFF");
  resident3 = await ctxFor("resident03@cedarheights.demo", "RESIDENT");

  const user = await db.user.create({ data: { name: "Auth Test", email: EMAIL, passwordHash: await bcrypt.hash(PASSWORD, 10) } });
  userId = user.id;
  const membership = await db.societyMembership.create({ data: { societyId: admin.societyId, userId, role: "RECEIVING_STAFF" } });
  membershipId = membership.id;
  subject = await ctxForMembership(membershipId);
});

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { entityId: userId } });
  await db.societyMembership.deleteMany({ where: { userId } });
  await db.user.delete({ where: { id: userId } });
  await db.$disconnect();
});

const state = () => db.user.findUniqueOrThrow({ where: { id: userId }, select: { failedLoginCount: true, lockedUntil: true } });

describe("authenticate", () => {
  it("accepts the right password and returns the role", async () => {
    expect(await authenticate(EMAIL, PASSWORD)).toMatchObject({ ok: true, userId, membershipId, role: "RECEIVING_STAFF" });
  });

  it("treats unknown emails and wrong passwords the same way", async () => {
    expect(await authenticate(`nobody-${tag}@example.test`, "whatever")).toEqual({ ok: false });
    expect(await authenticate(EMAIL, "wrong-password")).toEqual({ ok: false });
    expect((await state()).failedLoginCount).toBe(1);
  });

  it("a successful sign-in resets the failure counter", async () => {
    expect(await authenticate(EMAIL, PASSWORD)).toMatchObject({ ok: true });
    expect(await state()).toMatchObject({ failedLoginCount: 0, lockedUntil: null });
  });

  it("locks the account after too many failures, even for the right password", async () => {
    for (let i = 0; i < MAX_FAILED_LOGINS; i++) expect(await authenticate(EMAIL, "wrong-password")).toEqual({ ok: false });
    const locked = await state();
    expect(locked.lockedUntil).not.toBeNull();
    expect(locked.lockedUntil!.getTime()).toBeGreaterThan(Date.now());

    expect(await authenticate(EMAIL, PASSWORD)).toEqual({ ok: false });
    // wrong attempts while locked do not extend the lock
    const before = (await state()).lockedUntil!.getTime();
    await authenticate(EMAIL, "wrong-password");
    expect((await state()).lockedUntil!.getTime()).toBe(before);
  });

  it("works again once the lock has expired, and clears the lock", async () => {
    await db.user.update({ where: { id: userId }, data: { lockedUntil: new Date(Date.now() - 1000) } });
    expect(await authenticate(EMAIL, PASSWORD)).toMatchObject({ ok: true });
    expect(await state()).toMatchObject({ failedLoginCount: 0, lockedUntil: null });
  });

  it("refuses deactivated accounts", async () => {
    await db.societyMembership.update({ where: { id: membershipId }, data: { isActive: false } });
    expect(await authenticate(EMAIL, PASSWORD)).toEqual({ ok: false });
    await db.societyMembership.update({ where: { id: membershipId }, data: { isActive: true } });
    expect(await authenticate(EMAIL, PASSWORD)).toMatchObject({ ok: true });
  });
});

describe("changePassword", () => {
  it("rejects a wrong current password and counts it as a failed attempt", async () => {
    await db.user.update({ where: { id: userId }, data: { failedLoginCount: 0, lockedUntil: null } });
    await expect(changePassword(subject, "not-my-password", "Brand#New123")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect((await state()).failedLoginCount).toBe(1);
  });

  it("rejects reusing the same password", async () => {
    await expect(changePassword(subject, PASSWORD, PASSWORD)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("changes the password: the new one works, the old one does not, and it is audited", async () => {
    await changePassword(subject, PASSWORD, "Brand#New123");
    expect(await authenticate(EMAIL, "Brand#New123")).toMatchObject({ ok: true });
    expect(await authenticate(EMAIL, PASSWORD)).toEqual({ ok: false });
    expect((await db.auditLog.findFirst({ where: { entityId: userId, action: "PASSWORD_CHANGED" } }))?.actorUserId).toBe(userId);
    const row = await db.user.findUniqueOrThrow({ where: { id: userId } });
    expect(row.passwordHash).not.toContain("Brand#New123");
  });
});

describe("admin password reset", () => {
  it("lets the admin set a new temporary password, which also clears a lock", async () => {
    await db.user.update({ where: { id: userId }, data: { failedLoginCount: 0, lockedUntil: new Date(Date.now() + 600_000) } });
    await resetPassword(admin, membershipId, "Temp#Reset99");
    expect(await authenticate(EMAIL, "Temp#Reset99")).toMatchObject({ ok: true });
    expect((await db.auditLog.findFirst({ where: { entityId: userId, action: "PASSWORD_RESET" } }))?.actorUserId).toBe(admin.userId);
  });

  it("is limited to the admin, to non-admin targets, and to sensible passwords", async () => {
    await expect(resetPassword(desk, membershipId, "Another#Pass1")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(resetPassword(resident3, membershipId, "Another#Pass1")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(resetPassword(admin, admin.membershipId, "Another#Pass1")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(resetPassword(admin, membershipId, "short")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    // unchanged by the failed attempts above
    expect(await authenticate(EMAIL, "Temp#Reset99")).toMatchObject({ ok: true });
  });
});
