import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { AuthContext } from "@/lib/auth/types";
import { addDaysToKey, formatSlotDate, formatWindow, todayDateIST, todayKeyIST } from "@/lib/format";
import { assertCan } from "@/lib/permissions";

// ---------------------------------------------------------------- reading

export type WindowRow = { id: string; startTime: string; windowLabel: string; capacity: number; booked: number; isActive: boolean };
export type WindowsForDate = { dateKey: string; dateLabel: string; defaultCapacity: number; windows: WindowRow[] };

export async function getWindowsForDate(ctx: AuthContext, dateKey?: string): Promise<WindowsForDate> {
  assertCan(ctx.role, "slots:manage");
  const date = dateKey ? new Date(`${dateKey}T00:00:00Z`) : todayDateIST();

  const [society, slots] = await Promise.all([
    db.society.findUniqueOrThrow({ where: { id: ctx.societyId }, select: { defaultSlotCapacity: true } }),
    db.deliverySlot.findMany({
      where: { societyId: ctx.societyId, date },
      orderBy: { startTime: "asc" },
      include: { _count: { select: { bookings: { where: { status: "ACTIVE" } } } } },
    }),
  ]);

  return {
    dateKey: date.toISOString().slice(0, 10),
    dateLabel: formatSlotDate(date),
    defaultCapacity: society.defaultSlotCapacity,
    windows: slots.map((s) => ({
      id: s.id,
      startTime: s.startTime,
      windowLabel: formatWindow(s.startTime, s.endTime),
      capacity: s.capacity,
      booked: s._count.bookings,
      isActive: s.isActive,
    })),
  };
}

// ---------------------------------------------------------------- creating

export async function createWindows(
  ctx: AuthContext,
  input: { fromKey: string; toKey: string; startTime: string; endTime: string; capacity: number },
): Promise<{ created: number; skipped: number }> {
  assertCan(ctx.role, "slots:manage");
  if (input.fromKey < todayKeyIST()) throw new AppError("VALIDATION_ERROR", "Choose today or a later date.");

  const data: Prisma.DeliverySlotCreateManyInput[] = [];
  for (let key = input.fromKey; key <= input.toKey; key = addDaysToKey(key, 1)) {
    data.push({
      societyId: ctx.societyId,
      date: new Date(`${key}T00:00:00Z`),
      startTime: input.startTime,
      endTime: input.endTime,
      capacity: input.capacity,
    });
    if (data.length > 31) throw new AppError("VALIDATION_ERROR", "Create at most 31 days at a time.");
  }

  const created = await db.$transaction(async (tx) => {
    const result = await tx.deliverySlot.createMany({ data, skipDuplicates: true });
    await tx.auditLog.create({
      data: {
        societyId: ctx.societyId,
        actorUserId: ctx.userId,
        action: "WINDOWS_CREATED",
        entityType: "Society",
        entityId: ctx.societyId,
        metadata: { from: input.fromKey, to: input.toKey, start: input.startTime, end: input.endTime, capacity: input.capacity, created: result.count },
      },
    });
    return result.count;
  });

  return { created, skipped: data.length - created };
}

// ---------------------------------------------------------------- editing

export async function updateWindow(ctx: AuthContext, slotId: string, input: { capacity: number; isActive: boolean }): Promise<void> {
  assertCan(ctx.role, "slots:manage");

  await db.$transaction(async (tx) => {
    // Same row lock the booking code takes, so this cannot race with a booking.
    const rows = await tx.$queryRaw<Array<{ id: string; capacity: number; isActive: boolean }>>`
      SELECT "id", "capacity", "isActive" FROM "DeliverySlot"
      WHERE "id" = ${slotId} AND "societyId" = ${ctx.societyId} FOR UPDATE`;
    const slot = rows[0];
    if (!slot) throw new AppError("NOT_FOUND", "That delivery window does not exist.");

    const booked = await tx.slotBooking.count({ where: { slotId, societyId: ctx.societyId, status: "ACTIVE" } });
    if (input.capacity < booked) {
      throw new AppError("VALIDATION_ERROR", `${booked} ${booked === 1 ? "parcel is" : "parcels are"} already booked in this window, so the capacity cannot be lower than ${booked}.`);
    }
    if (!input.isActive && booked > 0) {
      throw new AppError("VALIDATION_ERROR", `This window has ${booked} booked ${booked === 1 ? "parcel" : "parcels"}. Those residents need to move their delivery time before the window can be closed.`);
    }

    await tx.deliverySlot.update({ where: { id: slotId }, data: { capacity: input.capacity, isActive: input.isActive } });
    await tx.auditLog.create({
      data: {
        societyId: ctx.societyId,
        actorUserId: ctx.userId,
        action: "WINDOW_UPDATED",
        entityType: "DeliverySlot",
        entityId: slotId,
        metadata: { capacityBefore: slot.capacity, capacityAfter: input.capacity, activeBefore: slot.isActive, activeAfter: input.isActive },
      },
    });
  }, { timeout: 20_000, maxWait: 10_000 });
}