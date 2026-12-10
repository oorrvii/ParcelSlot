import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { AuthContext } from "@/lib/auth/types";
import { formatSlotDate, formatWindow, todayDateIST } from "@/lib/format";
import { assertCan } from "@/lib/permissions";
import { assertTransition } from "@/server/domain/parcel-status";
import { BOOKING_CUTOFF_MINUTES, dateKey, isPastCutoff, slotStartInstant } from "@/server/domain/slot-rules";
import { getParcelForContext } from "@/server/policies/parcel-access";
import { parcelScope } from "@/server/policies/parcel-scope";

const TX_OPTIONS = { timeout: 20_000, maxWait: 10_000 } as const;

// ---------------------------------------------------------------- availability

export type SlotOption = {
  id: string;
  dateKey: string;
  dateLabel: string;
  windowLabel: string;
  capacity: number;
  remaining: number;
  state: "available" | "full" | "closed";
  isCurrent: boolean;
};

const MAX_RANGE_DAYS = 13;

/** The society's own booking cutoff (set in Settings), falling back to the default. */
async function cutoffMinutes(client: Pick<typeof db, "society">, societyId: string): Promise<number> {
  const society = await client.society.findUnique({ where: { id: societyId }, select: { bookingCutoffMinutes: true } });
  return society?.bookingCutoffMinutes ?? BOOKING_CUTOFF_MINUTES;
}

export async function getSlotAvailability(
  ctx: AuthContext,
  parcelId: string,
  opts: { from?: Date; to?: Date } = {},
): Promise<SlotOption[]> {
  assertCan(ctx.role, "parcel:schedule:own");
  const parcel = await getParcelForContext(ctx, parcelId); // residents: own parcels only

  const from = opts.from ?? todayDateIST();
  const requestedTo = opts.to ?? new Date(from.getTime() + 6 * 86_400_000);
  const maxTo = new Date(from.getTime() + MAX_RANGE_DAYS * 86_400_000);
  const to = requestedTo > maxTo ? maxTo : requestedTo;
  if (to < from) return [];

  const slots = await db.deliverySlot.findMany({
    where: { societyId: ctx.societyId, isActive: true, date: { gte: from, lte: to } },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });
  if (slots.length === 0) return [];

  const counts = await db.slotBooking.groupBy({
    by: ["slotId"],
    where: { societyId: ctx.societyId, status: "ACTIVE", slotId: { in: slots.map((s) => s.id) } },
    _count: { _all: true },
  });
  const booked = new Map(counts.map((c) => [c.slotId, c._count._all]));
  const now = new Date();
  const cutoff = await cutoffMinutes(db, ctx.societyId);

  return slots.map((s) => {
    const remaining = Math.max(s.capacity - (booked.get(s.id) ?? 0), 0);
    const closed = isPastCutoff(slotStartInstant(s.date, s.startTime), now, cutoff);
    return {
      id: s.id,
      dateKey: dateKey(s.date),
      dateLabel: formatSlotDate(s.date),
      windowLabel: formatWindow(s.startTime, s.endTime),
      capacity: s.capacity,
      remaining,
      state: closed ? "closed" : remaining === 0 ? "full" : "available",
      isCurrent: parcel.currentSlotId === s.id,
    };
  });
}

// ---------------------------------------------------------------- locking helpers

type LockedSlot = { id: string; capacity: number; isActive: boolean; date: Date; startTime: string; endTime: string };

async function lockParcel(tx: Prisma.TransactionClient, societyId: string, parcelId: string): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "Parcel" WHERE "id" = ${parcelId} AND "societyId" = ${societyId} FOR UPDATE`;
  if (rows.length === 0) throw new AppError("NOT_FOUND");
}

/** Row lock: concurrent bookings for the same slot queue up here, so the capacity check below is race-free. */
async function lockSlot(tx: Prisma.TransactionClient, societyId: string, slotId: string): Promise<LockedSlot> {
  const rows = await tx.$queryRaw<LockedSlot[]>`
    SELECT "id", "capacity", "isActive", "date", "startTime", "endTime"
    FROM "DeliverySlot" WHERE "id" = ${slotId} AND "societyId" = ${societyId} FOR UPDATE`;
  const slot = rows[0];
  if (!slot) throw new AppError("NOT_FOUND", "That delivery window does not exist.");
  return slot;
}

const ASSIGNED_MESSAGE = "A runner has already been assigned. Please contact the society desk to change the time.";

// ---------------------------------------------------------------- book / reschedule

export type ScheduleResult = { mode: "booked" | "rescheduled"; slotId: string };

/**
 * Books a delivery window for a parcel, or moves an existing booking to another window.
 * Lock order is always parcel -> slot, so concurrent requests cannot deadlock each other.
 */
export async function scheduleSlot(ctx: AuthContext, parcelId: string, slotId: string): Promise<ScheduleResult> {
  assertCan(ctx.role, "parcel:schedule:own");
  await getParcelForContext(ctx, parcelId); // fast fail: must be the resident's own parcel

  return db.$transaction(async (tx) => {
    await lockParcel(tx, ctx.societyId, parcelId);

    // Re-read after locking: the status may have changed while we waited.
    const parcel = await tx.parcel.findFirst({ where: { AND: [{ id: parcelId }, parcelScope(ctx)] } });
    if (!parcel) throw new AppError("NOT_FOUND");

    const isReschedule = parcel.status === "SCHEDULED";
    if (parcel.status === "ASSIGNED") throw new AppError("PARCEL_NOT_ELIGIBLE", ASSIGNED_MESSAGE);
    if (!isReschedule) {
      if (parcel.status !== "RECEIVED_AT_DESK" && parcel.status !== "FAILED") throw new AppError("PARCEL_NOT_ELIGIBLE");
      assertTransition(parcel.status, "SCHEDULED");
    }

    const slot = await lockSlot(tx, ctx.societyId, slotId);
    if (!slot.isActive) throw new AppError("SLOT_CLOSED");
    if (isPastCutoff(slotStartInstant(slot.date, slot.startTime), new Date(), await cutoffMinutes(tx, ctx.societyId))) {
      throw new AppError("BOOKING_CUTOFF_PASSED");
    }
    if (isReschedule && parcel.currentSlotId === slot.id) {
      throw new AppError("VALIDATION_ERROR", "This parcel is already booked in that window.");
    }

    const activeCount = await tx.slotBooking.count({ where: { societyId: ctx.societyId, slotId: slot.id, status: "ACTIVE" } });
    if (activeCount >= slot.capacity) throw new AppError("SLOT_FULL");

    if (isReschedule) {
      await tx.slotBooking.updateMany({
        where: { parcelId: parcel.id, societyId: ctx.societyId, status: "ACTIVE" },
        data: { status: "CANCELLED", cancelledAt: new Date() },
      });
    }
    await tx.slotBooking.create({
      data: { societyId: ctx.societyId, parcelId: parcel.id, slotId: slot.id, bookedByUserId: ctx.userId, status: "ACTIVE" },
    });
    await tx.parcel.update({ where: { id: parcel.id }, data: { status: "SCHEDULED", currentSlotId: slot.id } });

    const when = `${formatSlotDate(slot.date)}, ${formatWindow(slot.startTime, slot.endTime)}`;
    await tx.parcelEvent.create({
      data: {
        societyId: ctx.societyId,
        parcelId: parcel.id,
        actorUserId: ctx.userId,
        eventType: isReschedule ? "SLOT_RESCHEDULED" : "SLOT_BOOKED",
        fromStatus: parcel.status,
        toStatus: "SCHEDULED",
        metadata: isReschedule ? { fromSlotId: parcel.currentSlotId, toSlotId: slot.id } : { slotId: slot.id },
      },
    });
    await tx.notification.create({
      data: {
        societyId: ctx.societyId,
        userId: ctx.userId,
        parcelId: parcel.id,
        type: isReschedule ? "SLOT_RESCHEDULED" : "SLOT_BOOKED",
        title: isReschedule ? "Delivery time changed" : "Delivery time confirmed",
        body: `Your ${parcel.carrierName} parcel is scheduled for ${when}.`,
      },
    });
    await tx.auditLog.create({
      data: {
        societyId: ctx.societyId,
        actorUserId: ctx.userId,
        action: isReschedule ? "SLOT_RESCHEDULED" : "SLOT_BOOKED",
        entityType: "Parcel",
        entityId: parcel.id,
        metadata: { slotId: slot.id, previousSlotId: parcel.currentSlotId },
      },
    });

    return { mode: isReschedule ? "rescheduled" : "booked", slotId: slot.id } satisfies ScheduleResult;
  }, TX_OPTIONS);
}

// ---------------------------------------------------------------- cancel

export async function cancelBooking(ctx: AuthContext, parcelId: string): Promise<void> {
  assertCan(ctx.role, "parcel:schedule:own");
  await getParcelForContext(ctx, parcelId);

  await db.$transaction(async (tx) => {
    await lockParcel(tx, ctx.societyId, parcelId);
    const parcel = await tx.parcel.findFirst({ where: { AND: [{ id: parcelId }, parcelScope(ctx)] } });
    if (!parcel) throw new AppError("NOT_FOUND");

    if (parcel.status === "ASSIGNED") throw new AppError("PARCEL_NOT_ELIGIBLE", ASSIGNED_MESSAGE);
    if (parcel.status !== "SCHEDULED") throw new AppError("PARCEL_NOT_ELIGIBLE", "This parcel does not have a delivery time to cancel.");
    assertTransition("SCHEDULED", "RECEIVED_AT_DESK");

    const booking = await tx.slotBooking.findFirst({
      where: { parcelId: parcel.id, societyId: ctx.societyId, status: "ACTIVE" },
      include: { slot: true },
    });
    if (booking) {
      if (isPastCutoff(slotStartInstant(booking.slot.date, booking.slot.startTime), new Date(), await cutoffMinutes(tx, ctx.societyId))) {
        throw new AppError("BOOKING_CUTOFF_PASSED", "It is too close to the delivery window to cancel. Please contact the society desk.");
      }
      await tx.slotBooking.update({ where: { id: booking.id }, data: { status: "CANCELLED", cancelledAt: new Date() } });
    }

    await tx.parcel.update({ where: { id: parcel.id }, data: { status: "RECEIVED_AT_DESK", currentSlotId: null } });
    await tx.parcelEvent.create({
      data: {
        societyId: ctx.societyId,
        parcelId: parcel.id,
        actorUserId: ctx.userId,
        eventType: "SLOT_CANCELLED",
        fromStatus: "SCHEDULED",
        toStatus: "RECEIVED_AT_DESK",
      },
    });
    await tx.notification.create({
      data: {
        societyId: ctx.societyId,
        userId: ctx.userId,
        parcelId: parcel.id,
        type: "SLOT_CANCELLED",
        title: "Delivery time cancelled",
        body: `Your ${parcel.carrierName} parcel is back at the desk. Choose a new time whenever you are ready.`,
      },
    });
    await tx.auditLog.create({
      data: {
        societyId: ctx.societyId,
        actorUserId: ctx.userId,
        action: "SLOT_CANCELLED",
        entityType: "Parcel",
        entityId: parcel.id,
        metadata: { slotId: parcel.currentSlotId },
      },
    });
  }, TX_OPTIONS);
}
