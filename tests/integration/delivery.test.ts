/**
 * Runs against your real (seeded) database. Run `npx prisma db seed` first.
 * Creates its own parcels and delivery windows far in the future and deletes them afterwards.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import type { AuthContext } from "@/lib/auth/types";
import { todayDateIST } from "@/lib/format";
import { OTP_MAX_ATTEMPTS } from "@/server/domain/otp";
import { completeDelivery, failDelivery, getRunnerTask, listRunnerTasks, startDelivery } from "@/server/services/delivery";
import { assignRunner, getScheduleBoard, unassignRunner } from "@/server/services/operations";
import { createParcel, getParcelDetail } from "@/server/services/parcels";
import { scheduleSlot } from "@/server/services/scheduling";
import { ctxFor } from "../helpers/ctx";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

const DAY = 86_400_000;
const BASE = 1000 + Math.floor(Math.random() * 500);
let dayCounter = 0;

const parcelIds: string[] = [];
const slotIds: string[] = [];

let desk: AuthContext;
let admin: AuthContext;
let runner1: AuthContext;
let runner2: AuthContext;
let resident3: AuthContext;
let resident4: AuthContext;

async function mkSlot() {
  const date = new Date(todayDateIST().getTime() + (BASE + dayCounter++) * DAY);
  const slot = await db.deliverySlot.create({ data: { societyId: desk.societyId, date, startTime: "10:00", endTime: "12:00", capacity: 10 } });
  slotIds.push(slot.id);
  return slot;
}

/** A parcel that is received and booked into the given window (status SCHEDULED). */
async function mkScheduled(slotId: string) {
  const { parcelId } = await createParcel(desk, { residentMembershipId: resident3.membershipId, carrierName: "Delivery Test", category: "SMALL_PACKAGE" });
  parcelIds.push(parcelId);
  await scheduleSlot(resident3, parcelId, slotId);
  return parcelId;
}

/** Scheduled -> assigned to runner1 -> started. Returns the assignment and the resident's code. */
async function mkOutForDelivery(slotId: string) {
  const parcelId = await mkScheduled(slotId);
  await assignRunner(admin, [parcelId], runner1.userId);
  const assignment = await db.deliveryAssignment.findFirstOrThrow({ where: { parcelId, status: "ASSIGNED" } });
  await startDelivery(runner1, assignment.id);
  const code = (await getParcelDetail(resident3, parcelId)).deliveryCode;
  if (!code) throw new Error("resident should see a delivery code");
  return { parcelId, assignmentId: assignment.id, code };
}

const wrongCode = (code: string) => (code === "000000" ? "111111" : "000000");

beforeAll(async () => {
  desk = await ctxFor("desk@cedarheights.demo", "RECEIVING_STAFF");
  admin = await ctxFor("admin@cedarheights.demo", "SOCIETY_ADMIN");
  runner1 = await ctxFor("runner1@cedarheights.demo", "RUNNER");
  runner2 = await ctxFor("runner2@cedarheights.demo", "RUNNER");
  resident3 = await ctxFor("resident03@cedarheights.demo", "RESIDENT");
  resident4 = await ctxFor("resident04@cedarheights.demo", "RESIDENT");
});

afterAll(async () => {
  if (parcelIds.length) {
    await db.deliveryOtp.deleteMany({ where: { parcelId: { in: parcelIds } } });
    await db.notification.deleteMany({ where: { parcelId: { in: parcelIds } } });
    await db.parcelEvent.deleteMany({ where: { parcelId: { in: parcelIds } } });
    await db.auditLog.deleteMany({ where: { entityId: { in: parcelIds } } });
    await db.deliveryAssignment.deleteMany({ where: { parcelId: { in: parcelIds } } });
    await db.slotBooking.deleteMany({ where: { parcelId: { in: parcelIds } } });
    await db.parcel.deleteMany({ where: { id: { in: parcelIds } } });
  }
  if (slotIds.length) await db.deliverySlot.deleteMany({ where: { id: { in: slotIds } } });
  await db.$disconnect();
});

describe("assigning runners", () => {
  it("assigns scheduled parcels to a runner in one batch, with events and notifications", async () => {
    const slot = await mkSlot();
    const a = await mkScheduled(slot.id);
    const b = await mkScheduled(slot.id);

    const result = await assignRunner(admin, [a, b], runner1.userId);
    expect(result.count).toBe(2);

    for (const id of [a, b]) {
      expect((await db.parcel.findUniqueOrThrow({ where: { id } })).status).toBe("ASSIGNED");
      const assignment = await db.deliveryAssignment.findFirstOrThrow({ where: { parcelId: id } });
      expect(assignment).toMatchObject({ runnerUserId: runner1.userId, assignedByUserId: admin.userId, status: "ASSIGNED" });
      const last = await db.parcelEvent.findFirstOrThrow({ where: { parcelId: id }, orderBy: { createdAt: "desc" } });
      expect(last).toMatchObject({ eventType: "RUNNER_ASSIGNED", fromStatus: "SCHEDULED", toStatus: "ASSIGNED" });
      expect(await db.notification.count({ where: { parcelId: id, type: "RUNNER_ASSIGNED" } })).toBe(1);
    }
  });

  it("only the society admin can assign", async () => {
    const slot = await mkSlot();
    const id = await mkScheduled(slot.id);
    await expect(assignRunner(desk, [id], runner1.userId)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(assignRunner(resident3, [id], runner1.userId)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(assignRunner(runner1, [id], runner1.userId)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await db.parcel.findUniqueOrThrow({ where: { id } })).status).toBe("SCHEDULED");
  });

  it("rejects a user who is not a runner of this society", async () => {
    const slot = await mkSlot();
    const id = await mkScheduled(slot.id);
    await expect(assignRunner(admin, [id], resident3.userId)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("rejects parcels that are not scheduled, and changes nothing in the batch", async () => {
    const slot = await mkSlot();
    const scheduled = await mkScheduled(slot.id);
    const { parcelId: unscheduled } = await createParcel(desk, { residentMembershipId: resident3.membershipId, carrierName: "X", category: "OTHER" });
    parcelIds.push(unscheduled);

    await expect(assignRunner(admin, [scheduled, unscheduled], runner1.userId)).rejects.toMatchObject({ code: "PARCEL_NOT_ELIGIBLE" });
    expect((await db.parcel.findUniqueOrThrow({ where: { id: scheduled } })).status).toBe("SCHEDULED");
    expect(await db.deliveryAssignment.count({ where: { parcelId: scheduled } })).toBe(0);
  });

  it("can reassign to another runner and unassign again", async () => {
    const slot = await mkSlot();
    const id = await mkScheduled(slot.id);
    await assignRunner(admin, [id], runner1.userId);

    await assignRunner(admin, [id], runner2.userId);
    const assignments = await db.deliveryAssignment.findMany({ where: { parcelId: id }, orderBy: { assignedAt: "asc" } });
    expect(assignments.map((a) => [a.runnerUserId, a.status])).toEqual([
      [runner1.userId, "CANCELLED"],
      [runner2.userId, "ASSIGNED"],
    ]);
    expect((await db.parcelEvent.findFirstOrThrow({ where: { parcelId: id }, orderBy: { createdAt: "desc" } })).eventType).toBe("RUNNER_REASSIGNED");

    await unassignRunner(admin, [id]);
    expect((await db.parcel.findUniqueOrThrow({ where: { id } })).status).toBe("SCHEDULED");
    expect(await db.deliveryAssignment.count({ where: { parcelId: id, status: "ASSIGNED" } })).toBe(0);
  });

  it("shows the assignment on the schedule board", async () => {
    const slot = await mkSlot();
    const id = await mkScheduled(slot.id);
    await assignRunner(admin, [id], runner2.userId);

    const board = await getScheduleBoard(admin, slot.date.toISOString().slice(0, 10));
    const row = board.rows.find((r) => r.parcelId === id);
    expect(row).toMatchObject({ status: "ASSIGNED", runnerUserId: runner2.userId, selectable: true });
    const info = board.slots.find((s) => s.id === slot.id);
    expect(info).toMatchObject({ capacity: 10, booked: 1, atCapacity: false });
    await expect(getScheduleBoard(resident3)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("runner access", () => {
  it("runners see only their own assignments", async () => {
    const slot = await mkSlot();
    const id = await mkScheduled(slot.id);
    await assignRunner(admin, [id], runner1.userId);
    const assignment = await db.deliveryAssignment.findFirstOrThrow({ where: { parcelId: id } });

    expect((await listRunnerTasks(runner1, "open")).some((t) => t.assignmentId === assignment.id)).toBe(true);
    expect((await listRunnerTasks(runner2, "open")).some((t) => t.assignmentId === assignment.id)).toBe(false);
    await expect(getRunnerTask(runner2, assignment.id)).rejects.toMatchObject({ code: "ASSIGNMENT_NOT_FOUND" });
    await expect(startDelivery(runner2, assignment.id)).rejects.toMatchObject({ code: "ASSIGNMENT_NOT_FOUND" });
    await expect(startDelivery(desk, assignment.id)).rejects.toMatchObject({ code: "FORBIDDEN" });

    const detail = await getRunnerTask(runner1, assignment.id);
    expect(Object.keys(detail)).not.toContain("residentName");
  });
});

describe("delivering with a code", () => {
  it("start -> resident sees code -> correct code completes the delivery", async () => {
    const slot = await mkSlot();
    const { parcelId, assignmentId, code } = await mkOutForDelivery(slot.id);

    expect((await db.parcel.findUniqueOrThrow({ where: { id: parcelId } })).status).toBe("OUT_FOR_DELIVERY");
    expect(code).toMatch(/^\d{6}$/);

    // The code is stored only as a hash, and only the owning resident can see it.
    const otp = await db.deliveryOtp.findFirstOrThrow({ where: { parcelId, consumedAt: null } });
    expect(otp.codeHash).not.toContain(code);
    expect((await getParcelDetail(desk, parcelId)).deliveryCode).toBeNull();
    expect((await getParcelDetail(admin, parcelId)).deliveryCode).toBeNull();
    await expect(getParcelDetail(resident4, parcelId)).rejects.toMatchObject({ code: "NOT_FOUND" });

    // Only the assigned runner can complete it.
    await expect(completeDelivery(runner2, assignmentId, code)).rejects.toMatchObject({ code: "ASSIGNMENT_NOT_FOUND" });
    await expect(completeDelivery(desk, assignmentId, code)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(completeDelivery(resident3, assignmentId, code)).rejects.toMatchObject({ code: "FORBIDDEN" });

    await completeDelivery(runner1, assignmentId, code);

    expect((await db.parcel.findUniqueOrThrow({ where: { id: parcelId } })).status).toBe("DELIVERED");
    expect((await db.deliveryAssignment.findUniqueOrThrow({ where: { id: assignmentId } })).status).toBe("COMPLETED");
    expect((await db.deliveryOtp.findUniqueOrThrow({ where: { id: otp.id } })).consumedAt).not.toBeNull();
    expect((await db.slotBooking.findFirstOrThrow({ where: { parcelId } })).status).toBe("COMPLETED");

    const types = (await db.parcelEvent.findMany({ where: { parcelId }, orderBy: { createdAt: "asc" } })).map((e) => e.eventType);
    expect(types).toEqual(["PARCEL_RECEIVED", "SLOT_BOOKED", "RUNNER_ASSIGNED", "DELIVERY_STARTED", "DELIVERED"]);
    expect((await getParcelDetail(resident3, parcelId)).deliveryCode).toBeNull();

    // Single use: completing again fails and changes nothing.
    await expect(completeDelivery(runner1, assignmentId, code)).rejects.toMatchObject({ code: "INVALID_STATUS_TRANSITION" });
  });

  it("counts wrong codes and locks after the attempt limit, even for the right code", async () => {
    const slot = await mkSlot();
    const { parcelId, assignmentId, code } = await mkOutForDelivery(slot.id);

    for (let i = 1; i < OTP_MAX_ATTEMPTS; i++) {
      await expect(completeDelivery(runner1, assignmentId, wrongCode(code))).rejects.toMatchObject({ code: "OTP_INVALID" });
    }
    await expect(completeDelivery(runner1, assignmentId, wrongCode(code))).rejects.toMatchObject({ code: "OTP_ATTEMPTS_EXCEEDED" });
    await expect(completeDelivery(runner1, assignmentId, code)).rejects.toMatchObject({ code: "OTP_ATTEMPTS_EXCEEDED" });

    expect((await db.parcel.findUniqueOrThrow({ where: { id: parcelId } })).status).toBe("OUT_FOR_DELIVERY");
    expect((await db.deliveryOtp.findFirstOrThrow({ where: { parcelId, consumedAt: null } })).attemptCount).toBe(OTP_MAX_ATTEMPTS);
  });

  it("cannot be brute-forced with parallel guesses", async () => {
    const slot = await mkSlot();
    const { parcelId, assignmentId, code } = await mkOutForDelivery(slot.id);

    const results = await Promise.allSettled(Array.from({ length: 8 }, () => completeDelivery(runner1, assignmentId, wrongCode(code))));
    const codes = results.map((r) => (r.status === "rejected" ? (r.reason as { code: string }).code : "OK"));

    expect(codes.filter((c) => c === "OTP_INVALID")).toHaveLength(OTP_MAX_ATTEMPTS - 1);
    expect(codes.filter((c) => c === "OTP_ATTEMPTS_EXCEEDED")).toHaveLength(8 - (OTP_MAX_ATTEMPTS - 1));
    expect((await db.deliveryOtp.findFirstOrThrow({ where: { parcelId, consumedAt: null } })).attemptCount).toBe(OTP_MAX_ATTEMPTS);
  });

  it("rejects an expired code", async () => {
    const slot = await mkSlot();
    const { parcelId, assignmentId, code } = await mkOutForDelivery(slot.id);
    await db.deliveryOtp.updateMany({ where: { parcelId, consumedAt: null }, data: { expiresAt: new Date(Date.now() - 60_000) } });
    await expect(completeDelivery(runner1, assignmentId, code)).rejects.toMatchObject({ code: "OTP_EXPIRED" });
    expect((await db.parcel.findUniqueOrThrow({ where: { id: parcelId } })).status).toBe("OUT_FOR_DELIVERY");
  });

  it("cannot be completed before the delivery has started", async () => {
    const slot = await mkSlot();
    const parcelId = await mkScheduled(slot.id);
    await assignRunner(admin, [parcelId], runner1.userId);
    const assignment = await db.deliveryAssignment.findFirstOrThrow({ where: { parcelId } });
    await expect(completeDelivery(runner1, assignment.id, "123456")).rejects.toMatchObject({ code: "INVALID_STATUS_TRANSITION" });
  });
});

describe("failed attempts", () => {
  it("marks the parcel failed, frees the booking and lets the resident reschedule", async () => {
    const slot = await mkSlot();
    const next = await mkSlot();
    const { parcelId, assignmentId, code } = await mkOutForDelivery(slot.id);

    await failDelivery(runner1, assignmentId, "NOT_HOME", "Rang twice");

    const parcel = await db.parcel.findUniqueOrThrow({ where: { id: parcelId } });
    expect(parcel).toMatchObject({ status: "FAILED", currentSlotId: null });
    expect((await db.deliveryAssignment.findUniqueOrThrow({ where: { id: assignmentId } })).status).toBe("FAILED");
    expect((await db.slotBooking.findFirstOrThrow({ where: { parcelId } })).status).toBe("CANCELLED");
    expect(await db.deliveryOtp.count({ where: { parcelId, consumedAt: null } })).toBe(0);
    const last = await db.parcelEvent.findFirstOrThrow({ where: { parcelId }, orderBy: { createdAt: "desc" } });
    expect(last).toMatchObject({ eventType: "DELIVERY_FAILED", fromStatus: "OUT_FOR_DELIVERY", toStatus: "FAILED" });
    expect(last.note).toContain("Nobody at home");

    // The old code no longer works, and residents don't see staff notes.
    await expect(completeDelivery(runner1, assignmentId, code)).rejects.toMatchObject({ code: "INVALID_STATUS_TRANSITION" });
    const residentView = await getParcelDetail(resident3, parcelId);
    expect(residentView.events.every((e) => e.note === null)).toBe(true);

    // Resident rebooks, admin assigns again: a fresh assignment is created.
    await expect(scheduleSlot(resident3, parcelId, next.id)).resolves.toMatchObject({ mode: "booked" });
    expect((await db.parcel.findUniqueOrThrow({ where: { id: parcelId } })).status).toBe("SCHEDULED");
    await assignRunner(admin, [parcelId], runner2.userId);
    expect(await db.deliveryAssignment.count({ where: { parcelId } })).toBe(2);
  });

  it("requires the delivery to have started, and the runner to own it", async () => {
    const slot = await mkSlot();
    const parcelId = await mkScheduled(slot.id);
    await assignRunner(admin, [parcelId], runner1.userId);
    const assignment = await db.deliveryAssignment.findFirstOrThrow({ where: { parcelId } });
    await expect(failDelivery(runner1, assignment.id, "NOT_HOME")).rejects.toMatchObject({ code: "INVALID_STATUS_TRANSITION" });
    await expect(failDelivery(runner2, assignment.id, "NOT_HOME")).rejects.toMatchObject({ code: "ASSIGNMENT_NOT_FOUND" });
    await expect(failDelivery(desk, assignment.id, "NOT_HOME")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
