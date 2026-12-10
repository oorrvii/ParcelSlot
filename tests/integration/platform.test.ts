/**
 * Runs against your real (seeded) database. Apply the Phase 10 migration first (see PHASE10.md).
 * Creates temporary societies and a temporary platform owner, and removes them afterwards.
 */
import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import type { AuthContext } from "@/lib/auth/types";
import { slugify } from "@/server/domain/slug";
import { authenticate } from "@/server/services/auth";
import { listResidents } from "@/server/services/people";
import { createSociety, getSocietyDetail, listSocieties, resetSocietyAdminPassword, setSocietyActive } from "@/server/services/platform";
import { getParcelForContext, listParcelsForContext } from "@/server/policies/parcel-access";
import { ctxFor, ctxForMembership } from "../helpers/ctx";
import { deleteSocieties } from "../helpers/cleanup";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

const tag = Date.now();
const emails: string[] = [];
const societyIds: string[] = [];
let owner: { userId: string };
let plainUserId: string;
let desk: AuthContext;
let cedarAdmin: AuthContext;

const mkInput = (suffix: string, over: Partial<Parameters<typeof createSociety>[1]> = {}) => {
  const adminEmail = `plat-${suffix}-${tag}@example.test`;
  emails.push(adminEmail);
  return { name: `Test Society ${suffix} ${tag}`, adminName: `Admin ${suffix}`, adminEmail, adminPassword: "Temp#Pass1234", createWindows: true, ...over };
};

beforeAll(async () => {
  desk = await ctxFor("desk@cedarheights.demo", "RECEIVING_STAFF");
  cedarAdmin = await ctxFor("admin@cedarheights.demo", "SOCIETY_ADMIN");

  const ownerEmail = `plat-owner-${tag}@example.test`;
  const plainEmail = `plat-plain-${tag}@example.test`;
  emails.push(ownerEmail, plainEmail);
  const hash = await bcrypt.hash("Owner#Pass123", 10);
  const o = await db.user.create({ data: { name: "Test Owner", email: ownerEmail, passwordHash: hash, isPlatformOwner: true } });
  owner = { userId: o.id };
  const p = await db.user.create({ data: { name: "Plain User", email: plainEmail, passwordHash: hash } });
  plainUserId = p.id;
});

afterAll(async () => {
  await deleteSocieties(societyIds);
  await db.user.deleteMany({ where: { email: { in: emails } } });
  await db.$disconnect();
});

describe("who may use the platform services", () => {
  it("rejects anyone who is not a platform owner", async () => {
    const input = mkInput("forbidden");
    await expect(createSociety({ userId: desk.userId }, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(createSociety({ userId: cedarAdmin.userId }, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(listSocieties({ userId: desk.userId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(setSocietyActive({ userId: desk.userId }, cedarAdmin.societyId, false)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await db.society.count({ where: { name: input.name } })).toBe(0);
  });

  it("a deactivated owner loses access", async () => {
    await db.user.update({ where: { id: owner.userId }, data: { isActive: false } });
    await expect(listSocieties(owner)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await db.user.update({ where: { id: owner.userId }, data: { isActive: true } });
    await expect(listSocieties(owner)).resolves.toBeDefined();
  });
});

describe("creating a society", () => {
  it("creates the society, its admin and standard windows, and records it", async () => {
    const input = mkInput("one");
    const { societyId } = await createSociety(owner, input);
    societyIds.push(societyId);

    const society = await db.society.findUniqueOrThrow({ where: { id: societyId } });
    expect(society).toMatchObject({ name: input.name, slug: slugify(input.name), isActive: true });
    expect(await db.deliverySlot.count({ where: { societyId } })).toBe(56);

    const membership = await db.societyMembership.findFirstOrThrow({ where: { societyId }, include: { user: true } });
    expect(membership).toMatchObject({ role: "SOCIETY_ADMIN", isActive: true });
    expect(membership.user.email).toBe(input.adminEmail);
    expect(membership.user.passwordHash).not.toContain("Temp#Pass");

    expect(await authenticate(input.adminEmail, input.adminPassword)).toMatchObject({ ok: true, role: "SOCIETY_ADMIN", isPlatformOwner: false });

    const audit = await db.auditLog.findFirstOrThrow({ where: { societyId, action: "SOCIETY_CREATED" } });
    expect(audit.actorUserId).toBe(owner.userId);
  });

  it("can skip the standard windows, and gives same-named societies different slugs", async () => {
    const a = await createSociety(owner, mkInput("same", { name: `Twin Heights ${tag}`, createWindows: false }));
    const b = await createSociety(owner, mkInput("same2", { name: `Twin Heights ${tag}`, createWindows: false }));
    societyIds.push(a.societyId, b.societyId);
    expect(await db.deliverySlot.count({ where: { societyId: a.societyId } })).toBe(0);
    const slugs = (await db.society.findMany({ where: { id: { in: [a.societyId, b.societyId] } } })).map((s) => s.slug).sort();
    expect(slugs[0]).not.toBe(slugs[1]);
  });

  it("refuses an admin email that already has an account, and creates nothing", async () => {
    const input = mkInput("dup", { adminEmail: "admin@cedarheights.demo" });
    await expect(createSociety(owner, input)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(await db.society.count({ where: { name: input.name } })).toBe(0);
  });
});

describe("a new society is separate from every other society", () => {
  it("starts empty, and cannot see Cedar Heights data (and the reverse)", async () => {
    const input = mkInput("iso");
    const { societyId } = await createSociety(owner, input);
    societyIds.push(societyId);
    const admin = await ctxForMembership((await db.societyMembership.findFirstOrThrow({ where: { societyId } })).id);

    expect(admin.societyId).toBe(societyId);
    expect(await listResidents(admin)).toEqual([]);
    expect(await listParcelsForContext(admin)).toEqual([]);

    const cedarParcel = await db.parcel.findFirstOrThrow({ where: { societyId: cedarAdmin.societyId } });
    await expect(getParcelForContext(admin, cedarParcel.id)).rejects.toMatchObject({ code: "NOT_FOUND" });

    const cedarResidents = await listResidents(cedarAdmin);
    expect(cedarResidents.some((r) => r.email.includes(`plat-iso-${tag}`))).toBe(false);
  });
});

describe("managing societies", () => {
  it("lists societies with counts only, and shows the detail with admins", async () => {
    const input = mkInput("list");
    const { societyId } = await createSociety(owner, input);
    societyIds.push(societyId);

    const row = (await listSocieties(owner)).find((s) => s.id === societyId)!;
    expect(row).toMatchObject({ name: input.name, flats: 0, residents: 0, team: 0, parcels30d: 0, adminEmail: input.adminEmail });

    const detail = await getSocietyDetail(owner, societyId);
    expect(detail.admins).toHaveLength(1);
    expect(detail.admins[0]).toMatchObject({ email: input.adminEmail, isActive: true });
    await expect(getSocietyDetail(owner, "00000000-0000-4000-8000-000000000000")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("deactivating a society stops its people signing in, and reactivating restores it", async () => {
    const input = mkInput("toggle");
    const { societyId } = await createSociety(owner, input);
    societyIds.push(societyId);

    await setSocietyActive(owner, societyId, false);
    expect(await authenticate(input.adminEmail, input.adminPassword)).toEqual({ ok: false });
    await setSocietyActive(owner, societyId, true);
    expect(await authenticate(input.adminEmail, input.adminPassword)).toMatchObject({ ok: true });

    const actions = (await db.auditLog.findMany({ where: { societyId }, orderBy: { createdAt: "asc" } })).map((a) => a.action);
    expect(actions).toEqual(["SOCIETY_CREATED", "SOCIETY_DEACTIVATED", "SOCIETY_ACTIVATED"]);
  });

  it("resets a society admin's password, but only for admins", async () => {
    const input = mkInput("reset");
    const { societyId } = await createSociety(owner, input);
    societyIds.push(societyId);
    const admin = await db.societyMembership.findFirstOrThrow({ where: { societyId } });
    await db.user.update({ where: { id: admin.userId }, data: { failedLoginCount: 0, lockedUntil: new Date(Date.now() + 600_000) } });

    await resetSocietyAdminPassword(owner, admin.id, "Fresh#Pass9999");
    expect(await authenticate(input.adminEmail, "Fresh#Pass9999")).toMatchObject({ ok: true });
    expect(await authenticate(input.adminEmail, input.adminPassword)).toEqual({ ok: false });

    const resident = await db.societyMembership.findFirstOrThrow({ where: { societyId: cedarAdmin.societyId, role: "RESIDENT" } });
    await expect(resetSocietyAdminPassword(owner, resident.id, "Fresh#Pass9999")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(resetSocietyAdminPassword(owner, admin.id, "short")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(resetSocietyAdminPassword({ userId: desk.userId }, admin.id, "Fresh#Pass9999")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("signing in as a platform owner", () => {
  it("works without any society membership; ordinary users without a society cannot sign in", async () => {
    const o = await db.user.findUniqueOrThrow({ where: { id: owner.userId } });
    expect(await authenticate(o.email, "Owner#Pass123")).toMatchObject({ ok: true, isPlatformOwner: true, membershipId: null, role: null });

    const p = await db.user.findUniqueOrThrow({ where: { id: plainUserId } });
    expect(await authenticate(p.email, "Owner#Pass123")).toEqual({ ok: false });
  });
});
