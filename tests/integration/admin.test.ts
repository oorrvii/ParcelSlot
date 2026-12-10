/**
 * Runs against your real (seeded) database. Run `npx prisma db seed` first
 * and apply the Phase 7 migration (see PHASE7.md).
 * Everything it creates is deleted afterwards and the society settings are restored.
 */
import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import type { AuthContext } from "@/lib/auth/types";
import { addDaysToKey, todayDateIST, todayKeyIST } from "@/lib/format";
import { getParcelExportRows, getReport, getTodayMetrics } from "@/server/services/analytics";
import { addResident, addTeamMember, listResidents, listTeam, setMembershipActive } from "@/server/services/people";
import { createParcel } from "@/server/services/parcels";
import { getSlotAvailability, scheduleSlot } from "@/server/services/scheduling";
import { getSocietySettings, listAuditLog, updateSocietySettings } from "@/server/services/settings";
import { createWindows, getWindowsForDate, updateWindow } from "@/server/services/slots";
import { ctxFor } from "../helpers/ctx";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

const tag = Date.now();
const DAY = 86_400_000;
const FAR = 1500 + Math.floor(Math.random() * 400); // days ahead, to avoid real windows

let admin: AuthContext;
let desk: AuthContext;
let runner1: AuthContext;
let resident3: AuthContext;
let originalSettings: Awaited<ReturnType<typeof getSocietySettings>>;

const createdEmails: string[] = [];
const parcelIds: string[] = [];
const slotIds: string[] = [];
const other: { societyId?: string; userId?: string; membershipId?: string; auditId?: string } = {};

const farKey = (offset: number) => addDaysToKey(todayKeyIST(), FAR + offset);

beforeAll(async () => {
  admin = await ctxFor("admin@cedarheights.demo", "SOCIETY_ADMIN");
  desk = await ctxFor("desk@cedarheights.demo", "RECEIVING_STAFF");
  runner1 = await ctxFor("runner1@cedarheights.demo", "RUNNER");
  resident3 = await ctxFor("resident03@cedarheights.demo", "RESIDENT");
  originalSettings = await getSocietySettings(admin);

  const society = await db.society.create({ data: { name: "Test Society D", slug: `test-d-${tag}` } });
  other.societyId = society.id;
  const user = await db.user.create({ data: { name: "Other Admin", email: `other-admin-${tag}@example.test`, passwordHash: "x" } });
  other.userId = user.id;
  const membership = await db.societyMembership.create({ data: { societyId: society.id, userId: user.id, role: "RECEIVING_STAFF" } });
  other.membershipId = membership.id;
  const audit = await db.auditLog.create({
    data: { societyId: society.id, actorUserId: user.id, action: "SETTINGS_UPDATED", entityType: "Society", entityId: society.id, metadata: {} },
  });
  other.auditId = audit.id;
});

afterAll(async () => {
  await db.society.update({
    where: { id: admin.societyId },
    data: {
      name: originalSettings.name,
      address: originalSettings.address,
      bookingCutoffMinutes: originalSettings.bookingCutoffMinutes,
      defaultSlotCapacity: originalSettings.defaultSlotCapacity,
    },
  });

  if (parcelIds.length) {
    await db.notification.deleteMany({ where: { parcelId: { in: parcelIds } } });
    await db.parcelEvent.deleteMany({ where: { parcelId: { in: parcelIds } } });
    await db.auditLog.deleteMany({ where: { entityId: { in: parcelIds } } });
    await db.slotBooking.deleteMany({ where: { parcelId: { in: parcelIds } } });
    await db.parcel.deleteMany({ where: { id: { in: parcelIds } } });
  }
  if (slotIds.length) await db.deliverySlot.deleteMany({ where: { id: { in: slotIds } } });

  // windows created through the service during the tests
  await db.deliverySlot.deleteMany({ where: { societyId: admin.societyId, date: { gte: new Date(`${farKey(0)}T00:00:00Z`) } } });

  if (createdEmails.length) {
    const users = await db.user.findMany({ where: { email: { in: createdEmails } }, select: { id: true } });
    const userIds = users.map((u) => u.id);
    const memberships = await db.societyMembership.findMany({ where: { userId: { in: userIds } }, select: { id: true, flatId: true } });
    await db.auditLog.deleteMany({ where: { entityId: { in: memberships.map((m) => m.id) } } });
    await db.societyMembership.deleteMany({ where: { userId: { in: userIds } } });
    await db.user.deleteMany({ where: { id: { in: userIds } } });
    // flats/buildings created for the test resident
    await db.flat.deleteMany({ where: { societyId: admin.societyId, building: { name: `ZT${tag}` } } });
    await db.building.deleteMany({ where: { societyId: admin.societyId, name: `ZT${tag}` } });
  }

  await db.auditLog.deleteMany({ where: { societyId: admin.societyId, action: { in: ["SETTINGS_UPDATED", "WINDOWS_CREATED", "WINDOW_UPDATED"] }, actorUserId: admin.userId, createdAt: { gte: new Date(tag) } } });
  if (other.auditId) await db.auditLog.delete({ where: { id: other.auditId } });
  if (other.membershipId) await db.societyMembership.delete({ where: { id: other.membershipId } });
  if (other.userId) await db.user.delete({ where: { id: other.userId } });
  if (other.societyId) await db.society.delete({ where: { id: other.societyId } });
  await db.$disconnect();
});

describe("settings", () => {
  it("only the society admin can read or change them", async () => {
    await expect(getSocietySettings(desk)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(getSocietySettings(resident3)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(updateSocietySettings(desk, { name: "Hacked", bookingCutoffMinutes: 0, defaultSlotCapacity: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await getSocietySettings(admin)).name).toBe(originalSettings.name);
  });

  it("saves changes and records them in the audit log", async () => {
    await updateSocietySettings(admin, { name: originalSettings.name, address: "Test street", bookingCutoffMinutes: 90, defaultSlotCapacity: 9 });
    expect(await getSocietySettings(admin)).toMatchObject({ address: "Test street", bookingCutoffMinutes: 90, defaultSlotCapacity: 9 });

    const log = await listAuditLog(admin, { action: "SETTINGS_UPDATED" });
    expect(log.rows[0]).toMatchObject({ action: "SETTINGS_UPDATED", actorName: admin.userName });
  });

  it("the booking cutoff really controls whether a window can be booked", async () => {
    // A window starting at 00:30 tomorrow (India) is always in the future but within 48 hours.
    const date = new Date(todayDateIST().getTime() + DAY);
    const slot = await db.deliverySlot.create({
      data: { societyId: admin.societyId, date, startTime: "00:30", endTime: "01:30", capacity: 5 },
    });
    slotIds.push(slot.id);
    const { parcelId } = await createParcel(desk, { residentMembershipId: resident3.membershipId, carrierName: "Cutoff Test", category: "OTHER" });
    parcelIds.push(parcelId);

    await updateSocietySettings(admin, { name: originalSettings.name, bookingCutoffMinutes: 2880, defaultSlotCapacity: 8 });
    await expect(scheduleSlot(resident3, parcelId, slot.id)).rejects.toMatchObject({ code: "BOOKING_CUTOFF_PASSED" });
    const closed = (await getSlotAvailability(resident3, parcelId, { from: date, to: date })).find((s) => s.id === slot.id);
    expect(closed?.state).toBe("closed");

    await updateSocietySettings(admin, { name: originalSettings.name, bookingCutoffMinutes: 0, defaultSlotCapacity: 8 });
    await expect(scheduleSlot(resident3, parcelId, slot.id)).resolves.toMatchObject({ mode: "booked" });

    await updateSocietySettings(admin, {
      name: originalSettings.name,
      address: originalSettings.address ?? undefined,
      bookingCutoffMinutes: originalSettings.bookingCutoffMinutes,
      defaultSlotCapacity: originalSettings.defaultSlotCapacity,
    });
  });
});

describe("delivery windows", () => {
  const input = () => ({ fromKey: farKey(0), toKey: farKey(2), startTime: "09:00", endTime: "11:00", capacity: 4 });

  it("only the admin can create or edit windows", async () => {
    await expect(createWindows(desk, input())).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(createWindows(resident3, input())).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(getWindowsForDate(runner1)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("creates one window per day, skips existing ones, and rejects past dates", async () => {
    expect(await createWindows(admin, input())).toEqual({ created: 3, skipped: 0 });
    expect(await createWindows(admin, input())).toEqual({ created: 0, skipped: 3 });
    await expect(createWindows(admin, { ...input(), fromKey: addDaysToKey(todayKeyIST(), -1), toKey: todayKeyIST() })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("will not lower capacity below, or close a window with, active bookings", async () => {
    const day = await getWindowsForDate(admin, farKey(0));
    const win = day.windows.find((w) => w.startTime === "09:00");
    expect(win).toBeDefined();
    const slotId = win!.id;

    // book two parcels into it
    for (let i = 0; i < 2; i++) {
      const { parcelId } = await createParcel(desk, { residentMembershipId: resident3.membershipId, carrierName: "Window Test", category: "OTHER" });
      parcelIds.push(parcelId);
      await scheduleSlot(resident3, parcelId, slotId);
    }

    await expect(updateWindow(admin, slotId, { capacity: 1, isActive: true })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(updateWindow(admin, slotId, { capacity: 4, isActive: false })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(updateWindow(desk, slotId, { capacity: 4, isActive: true })).rejects.toMatchObject({ code: "FORBIDDEN" });

    await updateWindow(admin, slotId, { capacity: 2, isActive: true });
    expect((await db.deliverySlot.findUniqueOrThrow({ where: { id: slotId } })).capacity).toBe(2);
    // now full: a third booking is refused
    const { parcelId: third } = await createParcel(desk, { residentMembershipId: resident3.membershipId, carrierName: "Window Test", category: "OTHER" });
    parcelIds.push(third);
    await expect(scheduleSlot(resident3, third, slotId)).rejects.toMatchObject({ code: "SLOT_FULL" });

    // an empty window can be closed
    const empty = (await getWindowsForDate(admin, farKey(1))).windows[0]!;
    await updateWindow(admin, empty.id, { capacity: 4, isActive: false });
    expect((await db.deliverySlot.findUniqueOrThrow({ where: { id: empty.id } })).isActive).toBe(false);
  });

  it("cannot edit another society's window", async () => {
    const foreign = await db.deliverySlot.create({
      data: { societyId: other.societyId!, date: new Date(`${farKey(5)}T00:00:00Z`), startTime: "09:00", endTime: "10:00", capacity: 3 },
    });
    try {
      await expect(updateWindow(admin, foreign.id, { capacity: 9, isActive: true })).rejects.toMatchObject({ code: "NOT_FOUND" });
    } finally {
      await db.deliverySlot.delete({ where: { id: foreign.id } });
    }
  });
});

describe("residents and team", () => {
  const email = (n: string) => `${n}-${tag}@example.test`;

  it("adds a resident with a new building and flat, and stores a hashed password", async () => {
    const e = email("new-resident");
    createdEmails.push(e);
    const { membershipId } = await addResident(admin, { name: "Test Resident", email: e, building: `ZT${tag}`, flatNumber: "901", password: "Passw0rd!x" });

    const m = await db.societyMembership.findUniqueOrThrow({ where: { id: membershipId }, include: { user: true, flat: { include: { building: true } } } });
    expect(m).toMatchObject({ role: "RESIDENT", societyId: admin.societyId, isActive: true });
    expect(m.flat?.flatNumber).toBe("901");
    expect(m.user.passwordHash).not.toContain("Passw0rd");
    expect(await bcrypt.compare("Passw0rd!x", m.user.passwordHash)).toBe(true);

    expect((await listResidents(admin, e)).map((r) => r.email)).toEqual([e]);
    expect((await db.auditLog.findFirst({ where: { entityId: membershipId } }))?.action).toBe("RESIDENT_ADDED");
  });

  it("refuses a duplicate email and non-admin callers", async () => {
    const e = email("new-resident");
    await expect(addResident(admin, { name: "Dup", email: e, building: `ZT${tag}`, flatNumber: "902", password: "Passw0rd!x" })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(addResident(desk, { name: "X", email: email("nope"), building: "A", flatNumber: "1", password: "Passw0rd!x" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(listResidents(resident3)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(listTeam(runner1)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("adds a team member and deactivation takes effect, reversibly", async () => {
    const e = email("new-runner");
    createdEmails.push(e);
    const { membershipId } = await addTeamMember(admin, { name: "Test Runner", email: e, role: "RUNNER", password: "Passw0rd!x" });
    expect((await listTeam(admin)).some((p) => p.membershipId === membershipId && p.isActive)).toBe(true);

    await setMembershipActive(admin, membershipId, false);
    expect((await db.societyMembership.findUniqueOrThrow({ where: { id: membershipId } })).isActive).toBe(false);
    await setMembershipActive(admin, membershipId, true);
    expect((await db.societyMembership.findUniqueOrThrow({ where: { id: membershipId } })).isActive).toBe(true);

    const actions = (await db.auditLog.findMany({ where: { entityId: membershipId }, orderBy: { createdAt: "asc" } })).map((a) => a.action);
    expect(actions).toEqual(["TEAM_MEMBER_ADDED", "MEMBER_DEACTIVATED", "MEMBER_ACTIVATED"]);
  });

  it("protects admins, runners with open deliveries, and other societies", async () => {
    const adminMembership = await db.societyMembership.findFirstOrThrow({ where: { societyId: admin.societyId, role: "SOCIETY_ADMIN" } });
    await expect(setMembershipActive(admin, adminMembership.id, false)).rejects.toMatchObject({ code: "FORBIDDEN" });

    // seeded runner1 has open (assigned / in-progress) deliveries
    await expect(setMembershipActive(admin, runner1.membershipId, false)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect((await db.societyMembership.findUniqueOrThrow({ where: { id: runner1.membershipId } })).isActive).toBe(true);

    await expect(setMembershipActive(admin, other.membershipId!, false)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(setMembershipActive(desk, runner1.membershipId, false)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("reports and audit log", () => {
  it("produces consistent report data for the admin only", async () => {
    const r = await getReport(admin, 7);
    expect(r.keys).toHaveLength(7);
    expect(r.keys.at(-1)).toBe(todayKeyIST());
    expect(r.received).toHaveLength(7);
    expect(r.totals.received).toBe(r.received.reduce((a, b) => a + b, 0));
    expect(r.totals.delivered).toBe(r.delivered.reduce((a, b) => a + b, 0));
    expect(r.totals.failed).toBe(r.failed.reduce((a, b) => a + b, 0));
    expect(r.utilization.every((u) => u.pct >= 0)).toBe(true);

    await expect(getReport(desk, 7)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(getReport(resident3, 7)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(getTodayMetrics(runner1)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("today's metrics are numbers and the parcel export has no resident names", async () => {
    const m = await getTodayMetrics(admin);
    for (const v of [m.receivedToday, m.awaitingScheduling, m.scheduledToday, m.deliveredToday, m.failedAwaitingReschedule]) {
      expect(Number.isInteger(v)).toBe(true);
    }
    const rows = await getParcelExportRows(admin, 30);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]).toHaveLength(7);
    const names = (await db.user.findMany({ where: { memberships: { some: { societyId: admin.societyId } } }, select: { name: true } })).map((u) => u.name);
    expect(rows.flat().some((cell) => cell !== null && names.includes(cell))).toBe(false);
  });

  it("the audit log is limited to your own society and to the admin", async () => {
    const mine = await listAuditLog(admin, {});
    expect(mine.rows.length).toBeGreaterThan(0);
    expect(mine.rows.some((r) => r.id === other.auditId)).toBe(false);
    await expect(listAuditLog(desk, {})).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(listAuditLog(resident3, {})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
