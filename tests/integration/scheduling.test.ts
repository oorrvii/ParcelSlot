/**
 * Runs against your real (seeded) database. Run `npx prisma db seed` first.
 * Creates its own parcels and delivery windows far in the future and deletes them afterwards.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import type { AuthContext } from "@/lib/auth/types";
import { todayDateIST } from "@/lib/format";
import { createParcel, placeOnHold } from "@/server/services/parcels";
import { cancelBooking, getSlotAvailability, scheduleSlot } from "@/server/services/scheduling";
import { ctxFor, ctxForMembership } from "../helpers/ctx";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

const tag = Date.now();
const DAY = 86_400_000;
const BASE = 300 + Math.floor(Math.random() * 500); // days ahead, to avoid clashing with real windows
let dayCounter = 0;
let pastCounter = 0;

const parcelIds: string[] = [];
const slotIds: string[] = [];
const other: { societyId?: string; slotId?: string } = {};

let desk: AuthContext;
let admin: AuthContext;
let runner: AuthContext;
let resident3: AuthContext;
let resident4: AuthContext;

async function mkSlot(capacity: number, opts: { isActive?: boolean } = {}) {
  const date = new Date(todayDateIST().getTime() + (BASE + dayCounter++) * DAY);
  const slot = await db.deliverySlot.create({
    data: { societyId: desk.societyId, date, startTime: "10:00", endTime: "12:00", capacity, isActive: opts.isActive ?? true },
  });
  slotIds.push(slot.id);
  return slot;
}

async function mkPastSlot() {
  const date = new Date(todayDateIST().getTime() - 5 * DAY);
  const slot = await db.deliverySlot.create({
    data: {
      societyId: desk.societyId,
      date,
      startTime: `03:${String(pastCounter++ + 10)}`,
      endTime: "04:59",
      capacity: 5,
    },
  });
  slotIds.push(slot.id);
  return slot;
}

async function mkParcel(owner: AuthContext = resident3) {
  const { parcelId } = await createParcel(desk, { residentMembershipId: owner.membershipId, carrierName: "Sched Test", category: "SMALL_PACKAGE" });
  parcelIds.push(parcelId);
  return parcelId;
}

const activeCount = (slotId: string) => db.slotBooking.count({ where: { slotId, status: "ACTIVE" } });

beforeAll(async () => {
  desk = await ctxFor("desk@cedarheights.demo", "RECEIVING_STAFF");
  admin = await ctxFor("admin@cedarheights.demo", "SOCIETY_ADMIN");
  runner = await ctxFor("runner1@cedarheights.demo", "RUNNER");
  resident3 = await ctxFor("resident03@cedarheights.demo", "RESIDENT");
  resident4 = await ctxFor("resident04@cedarheights.demo", "RESIDENT");

  const society = await db.society.create({ data: { name: "Test Society C", slug: `test-c-${tag}` } });
  other.societyId = society.id;
  const slot = await db.deliverySlot.create({
    data: { societyId: society.id, date: new Date(todayDateIST().getTime() + 30 * DAY), startTime: "10:00", endTime: "12:00", capacity: 5 },
  });
  other.slotId = slot.id;
});

afterAll(async () => {
  if (parcelIds.length) {
    await db.notification.deleteMany({ where: { parcelId: { in: parcelIds } } });
    await db.parcelEvent.deleteMany({ where: { parcelId: { in: parcelIds } } });
    await db.auditLog.deleteMany({ where: { entityId: { in: parcelIds } } });
    await db.slotBooking.deleteMany({ where: { parcelId: { in: parcelIds } } });
    await db.parcel.deleteMany({ where: { id: { in: parcelIds } } });
  }
  if (slotIds.length) await db.deliverySlot.deleteMany({ where: { id: { in: slotIds } } });
  if (other.slotId) await db.deliverySlot.delete({ where: { id: other.slotId } });
  if (other.societyId) await db.society.delete({ where: { id: other.societyId } });
  await db.$disconnect();
});

describe("booking a delivery window", () => {
  it("books a window, updates the parcel, records the event and notifies the resident", async () => {
    const slot = await mkSlot(3);
    const parcelId = await mkParcel();

    const result = await scheduleSlot(resident3, parcelId, slot.id);
    expect(result).toEqual({ mode: "booked", slotId: slot.id });

    const parcel = await db.parcel.findUniqueOrThrow({ where: { id: parcelId } });
    expect(parcel.status).toBe("SCHEDULED");
    expect(parcel.currentSlotId).toBe(slot.id);
    expect(await activeCount(slot.id)).toBe(1);

    const events = await db.parcelEvent.findMany({ where: { parcelId }, orderBy: { createdAt: "asc" } });
    expect(events.map((e) => e.eventType)).toEqual(["PARCEL_RECEIVED", "SLOT_BOOKED"]);
    expect(events[1]).toMatchObject({ fromStatus: "RECEIVED_AT_DESK", toStatus: "SCHEDULED", actorUserId: resident3.userId });

    const note = await db.notification.findFirst({ where: { parcelId, type: "SLOT_BOOKED" } });
    expect(note?.userId).toBe(resident3.userId);
  });

  it("only residents can book, and only their own parcels", async () => {
    const slot = await mkSlot(3);
    const parcelId = await mkParcel();
    await expect(scheduleSlot(desk, parcelId, slot.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(scheduleSlot(admin, parcelId, slot.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(scheduleSlot(runner, parcelId, slot.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(scheduleSlot(resident4, parcelId, slot.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await activeCount(slot.id)).toBe(0);
  });

  it("rejects a window from another society", async () => {
    const parcelId = await mkParcel();
    await expect(scheduleSlot(resident3, parcelId, other.slotId!)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("rejects inactive windows and windows past the booking cutoff", async () => {
    const parcelId = await mkParcel();
    const inactive = await mkSlot(3, { isActive: false });
    await expect(scheduleSlot(resident3, parcelId, inactive.id)).rejects.toMatchObject({ code: "SLOT_CLOSED" });
    const past = await mkPastSlot();
    await expect(scheduleSlot(resident3, parcelId, past.id)).rejects.toMatchObject({ code: "BOOKING_CUTOFF_PASSED" });
    expect((await db.parcel.findUniqueOrThrow({ where: { id: parcelId } })).status).toBe("RECEIVED_AT_DESK");
  });

  it("rejects parcels that are on hold, delivered or already assigned to a runner", async () => {
    const slot = await mkSlot(3);

    const heldId = await mkParcel();
    await placeOnHold(desk, heldId);
    await expect(scheduleSlot(resident3, heldId, slot.id)).rejects.toMatchObject({ code: "PARCEL_NOT_ELIGIBLE" });

    const delivered = await db.parcel.findFirstOrThrow({ where: { societyId: desk.societyId, status: "DELIVERED" } });
    const deliveredOwner = await ctxForMembership(delivered.residentMembershipId);
    await expect(scheduleSlot(deliveredOwner, delivered.id, slot.id)).rejects.toMatchObject({ code: "PARCEL_NOT_ELIGIBLE" });

    const assigned = await db.parcel.findFirstOrThrow({ where: { societyId: desk.societyId, status: "ASSIGNED" } });
    const assignedOwner = await ctxForMembership(assigned.residentMembershipId);
    await expect(scheduleSlot(assignedOwner, assigned.id, slot.id)).rejects.toMatchObject({
      code: "PARCEL_NOT_ELIGIBLE",
      message: expect.stringContaining("runner"),
    });
    expect(await activeCount(slot.id)).toBe(0);
  });
});

describe("capacity protection under concurrency", () => {
  it("never exceeds capacity when many residents book the same window at once", async () => {
    const slot = await mkSlot(3);
    const ids: string[] = [];
    for (let i = 0; i < 6; i++) ids.push(await mkParcel());

    const results = await Promise.allSettled(ids.map((id) => scheduleSlot(resident3, id, slot.id)));

    const ok = results.filter((r) => r.status === "fulfilled");
    const failed = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(ok).toHaveLength(3);
    expect(failed).toHaveLength(3);
    for (const f of failed) expect(f.reason).toMatchObject({ code: "SLOT_FULL" });

    expect(await activeCount(slot.id)).toBe(3);
    const booked = await db.parcel.count({ where: { id: { in: ids }, status: "SCHEDULED" } });
    const waiting = await db.parcel.count({ where: { id: { in: ids }, status: "RECEIVED_AT_DESK", currentSlotId: null } });
    expect(booked).toBe(3);
    expect(waiting).toBe(3);
  });

  it("gives the last seat to exactly one of two simultaneous requests", async () => {
    const slot = await mkSlot(1);
    const a = await mkParcel();
    const b = await mkParcel();
    const results = await Promise.allSettled([scheduleSlot(resident3, a, slot.id), scheduleSlot(resident3, b, slot.id)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await activeCount(slot.id)).toBe(1);
  });

  it("keeps a single active booking when the same parcel is submitted twice at once", async () => {
    const slot = await mkSlot(5);
    const parcelId = await mkParcel();
    const results = await Promise.allSettled([scheduleSlot(resident3, parcelId, slot.id), scheduleSlot(resident3, parcelId, slot.id)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.slotBooking.count({ where: { parcelId, status: "ACTIVE" } })).toBe(1);
  });

  it("the database itself refuses a second ACTIVE booking for one parcel (Phase 1 partial index)", async () => {
    const slot = await mkSlot(5);
    const parcelId = await mkParcel();
    await scheduleSlot(resident3, parcelId, slot.id);
    await expect(
      db.slotBooking.create({ data: { societyId: desk.societyId, parcelId, slotId: slot.id, bookedByUserId: resident3.userId, status: "ACTIVE" } }),
    ).rejects.toThrow();
  });
});

describe("rescheduling", () => {
  it("moves the booking, releasing the old capacity and taking the new", async () => {
    const a = await mkSlot(3);
    const b = await mkSlot(3);
    const parcelId = await mkParcel();
    await scheduleSlot(resident3, parcelId, a.id);

    const result = await scheduleSlot(resident3, parcelId, b.id);
    expect(result).toEqual({ mode: "rescheduled", slotId: b.id });

    expect(await activeCount(a.id)).toBe(0);
    expect(await activeCount(b.id)).toBe(1);
    expect(await db.slotBooking.count({ where: { parcelId, status: "ACTIVE" } })).toBe(1);
    const old = await db.slotBooking.findFirstOrThrow({ where: { parcelId, slotId: a.id } });
    expect(old.status).toBe("CANCELLED");
    expect(old.cancelledAt).not.toBeNull();
    expect((await db.parcel.findUniqueOrThrow({ where: { id: parcelId } })).currentSlotId).toBe(b.id);

    const types = (await db.parcelEvent.findMany({ where: { parcelId }, orderBy: { createdAt: "asc" } })).map((e) => e.eventType);
    expect(types).toEqual(["PARCEL_RECEIVED", "SLOT_BOOKED", "SLOT_RESCHEDULED"]);
  });

  it("refuses to reschedule into the window the parcel is already in", async () => {
    const a = await mkSlot(3);
    const parcelId = await mkParcel();
    await scheduleSlot(resident3, parcelId, a.id);
    await expect(scheduleSlot(resident3, parcelId, a.id)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("leaves the original booking untouched when the new window is full", async () => {
    const a = await mkSlot(3);
    const b = await mkSlot(1);
    const mover = await mkParcel();
    const filler = await mkParcel();
    await scheduleSlot(resident3, mover, a.id);
    await scheduleSlot(resident3, filler, b.id);

    await expect(scheduleSlot(resident3, mover, b.id)).rejects.toMatchObject({ code: "SLOT_FULL" });

    expect(await activeCount(a.id)).toBe(1);
    expect(await activeCount(b.id)).toBe(1);
    const parcel = await db.parcel.findUniqueOrThrow({ where: { id: mover } });
    expect(parcel.status).toBe("SCHEDULED");
    expect(parcel.currentSlotId).toBe(a.id);
  });
});

describe("cancelling a booking", () => {
  it("returns the parcel to the desk and frees the capacity", async () => {
    const slot = await mkSlot(1);
    const parcelId = await mkParcel();
    await scheduleSlot(resident3, parcelId, slot.id);

    await cancelBooking(resident3, parcelId);

    const parcel = await db.parcel.findUniqueOrThrow({ where: { id: parcelId } });
    expect(parcel.status).toBe("RECEIVED_AT_DESK");
    expect(parcel.currentSlotId).toBeNull();
    expect(await activeCount(slot.id)).toBe(0);
    const last = await db.parcelEvent.findFirstOrThrow({ where: { parcelId }, orderBy: { createdAt: "desc" } });
    expect(last).toMatchObject({ eventType: "SLOT_CANCELLED", fromStatus: "SCHEDULED", toStatus: "RECEIVED_AT_DESK" });

    // the freed seat can be used by another parcel
    const other2 = await mkParcel();
    await expect(scheduleSlot(resident3, other2, slot.id)).resolves.toMatchObject({ mode: "booked" });
  });

  it("refuses to cancel when there is nothing scheduled, or for another resident's parcel", async () => {
    const parcelId = await mkParcel();
    await expect(cancelBooking(resident3, parcelId)).rejects.toMatchObject({ code: "PARCEL_NOT_ELIGIBLE" });
    await expect(cancelBooking(resident4, parcelId)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(cancelBooking(desk, parcelId)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("availability", () => {
  it("reports remaining capacity and marks full windows", async () => {
    const slot = await mkSlot(2);
    const a = await mkParcel();
    const b = await mkParcel();
    const viewer = await mkParcel();
    await scheduleSlot(resident3, a, slot.id);

    const range = { from: slot.date, to: slot.date };
    let options = await getSlotAvailability(resident3, viewer, range);
    expect(options).toHaveLength(1);
    expect(options[0]).toMatchObject({ id: slot.id, capacity: 2, remaining: 1, state: "available", isCurrent: false });

    await scheduleSlot(resident3, b, slot.id);
    options = await getSlotAvailability(resident3, viewer, range);
    expect(options[0]).toMatchObject({ remaining: 0, state: "full" });
  });

  it("is limited to the resident who owns the parcel", async () => {
    const parcelId = await mkParcel();
    await expect(getSlotAvailability(resident4, parcelId)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(getSlotAvailability(desk, parcelId)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
