import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { AuthContext } from "@/lib/auth/types";
import { formatFlatLabel, formatParcelCode, formatSlotDate, formatWindow, todayDateIST } from "@/lib/format";
import { assertCan } from "@/lib/permissions";
import { assertTransition } from "@/server/domain/parcel-status";
import { lockParcel } from "@/server/services/locks";
import { parcelScope } from "@/server/policies/parcel-scope";
import type { ParcelStatus } from "@prisma/client";

const TX_OPTIONS = { timeout: 20_000, maxWait: 10_000 } as const;
const MAX_BATCH = 50;

// ---------------------------------------------------------------- schedule board

export type BoardSlot = { id: string; windowLabel: string; capacity: number; booked: number; atCapacity: boolean };
export type BoardRow = {
  parcelId: string;
  slotId: string;
  windowLabel: string;
  flatLabel: string;
  residentName: string;
  carrierName: string;
  status: ParcelStatus;
  runnerUserId: string | null;
  runnerName: string | null;
  selectable: boolean;
};
export type BoardRunner = { userId: string; name: string; openCount: number };
export type ScheduleBoard = { dateKey: string; dateLabel: string; slots: BoardSlot[]; rows: BoardRow[]; runners: BoardRunner[] };

export async function getScheduleBoard(ctx: AuthContext, dateKey?: string): Promise<ScheduleBoard> {
  assertCan(ctx.role, "delivery:assign");
  const date = dateKey ? new Date(`${dateKey}T00:00:00Z`) : todayDateIST();
  const key = date.toISOString().slice(0, 10);

  const slots = await db.deliverySlot.findMany({
    where: { societyId: ctx.societyId, date },
    orderBy: { startTime: "asc" },
  });
  const slotIds = slots.map((s) => s.id);

  const [counts, parcels, runnerMemberships, openByRunner] = await Promise.all([
    slotIds.length
      ? db.slotBooking.groupBy({ by: ["slotId"], where: { societyId: ctx.societyId, status: "ACTIVE", slotId: { in: slotIds } }, _count: { _all: true } })
      : Promise.resolve([]),
    slotIds.length
      ? db.parcel.findMany({
          where: { AND: [parcelScope(ctx), { currentSlotId: { in: slotIds } }] },
          include: {
            flat: { include: { building: true } },
            residentMembership: { include: { user: { select: { name: true } } } },
            currentSlot: true,
            assignments: {
              where: { status: { in: ["ASSIGNED", "IN_PROGRESS", "COMPLETED"] } },
              orderBy: { assignedAt: "desc" },
              take: 1,
              include: { runner: { select: { id: true, name: true } } },
            },
          },
        })
      : Promise.resolve([]),
    db.societyMembership.findMany({
      where: { societyId: ctx.societyId, role: "RUNNER", isActive: true, user: { isActive: true } },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { user: { name: "asc" } },
    }),
    db.deliveryAssignment.groupBy({
      by: ["runnerUserId"],
      where: { societyId: ctx.societyId, status: { in: ["ASSIGNED", "IN_PROGRESS"] } },
      _count: { _all: true },
    }),
  ]);

  const booked = new Map(counts.map((c) => [c.slotId, c._count._all]));
  const open = new Map(openByRunner.map((c) => [c.runnerUserId, c._count._all]));
  const windowOf = new Map(slots.map((s) => [s.id, formatWindow(s.startTime, s.endTime)]));
  const startOf = new Map(slots.map((s) => [s.id, s.startTime]));

  const rows: BoardRow[] = parcels
    .filter((p) => p.currentSlotId !== null)
    .map((p) => {
      const assignment = p.assignments[0];
      const active = assignment && (assignment.status === "ASSIGNED" || assignment.status === "IN_PROGRESS");
      return {
        parcelId: p.id,
        slotId: p.currentSlotId!,
        windowLabel: windowOf.get(p.currentSlotId!) ?? "",
        flatLabel: formatFlatLabel(p.flat.building.name, p.flat.flatNumber),
        residentName: p.residentMembership.user.name,
        carrierName: p.carrierName,
        status: p.status,
        runnerUserId: assignment ? assignment.runner.id : null,
        runnerName: assignment ? assignment.runner.name : null,
        selectable: p.status === "SCHEDULED" || p.status === "ASSIGNED",
        _sort: `${startOf.get(p.currentSlotId!) ?? ""}|${p.flat.building.name}${p.flat.flatNumber}`,
        _active: Boolean(active),
      };
    })
    .sort((a, b) => a._sort.localeCompare(b._sort))
    .map(({ _sort: _s, _active: _a, ...row }) => row);

  return {
    dateKey: key,
    dateLabel: formatSlotDate(date),
    slots: slots.map((s) => {
      const used = booked.get(s.id) ?? 0;
      return { id: s.id, windowLabel: formatWindow(s.startTime, s.endTime), capacity: s.capacity, booked: used, atCapacity: used >= s.capacity };
    }),
    rows,
    runners: runnerMemberships.map((m) => ({ userId: m.user.id, name: m.user.name, openCount: open.get(m.user.id) ?? 0 })),
  };
}

// ---------------------------------------------------------------- assign / unassign

function normaliseIds(parcelIds: string[]): string[] {
  const ids = [...new Set(parcelIds)].sort(); // fixed order: concurrent batches cannot deadlock
  if (ids.length === 0 || ids.length > MAX_BATCH) {
    throw new AppError("VALIDATION_ERROR", `Select between 1 and ${MAX_BATCH} parcels.`);
  }
  return ids;
}

export async function assignRunner(
  ctx: AuthContext,
  parcelIds: string[],
  runnerUserId: string,
): Promise<{ count: number; runnerName: string }> {
  assertCan(ctx.role, "delivery:assign");
  const ids = normaliseIds(parcelIds);

  // The runner must be an active runner of THIS society.
  const runner = await db.societyMembership.findFirst({
    where: { societyId: ctx.societyId, userId: runnerUserId, role: "RUNNER", isActive: true, user: { isActive: true } },
    include: { user: { select: { name: true } } },
  });
  if (!runner) throw new AppError("NOT_FOUND", "We could not find that runner in your society.");

  let changed = 0;
  await db.$transaction(async (tx) => {
    for (const parcelId of ids) {
      await lockParcel(tx, ctx.societyId, parcelId);
      const parcel = await tx.parcel.findFirst({
        where: { AND: [{ id: parcelId }, parcelScope(ctx)] },
        include: { residentMembership: { select: { userId: true } } },
      });
      if (!parcel) throw new AppError("NOT_FOUND");
      if (parcel.status !== "SCHEDULED" && parcel.status !== "ASSIGNED") {
        throw new AppError("PARCEL_NOT_ELIGIBLE", `Parcel ${formatParcelCode(parcel.id)} is not ready to be assigned to a runner.`);
      }

      const reassign = parcel.status === "ASSIGNED";
      if (reassign) {
        const previous = await tx.deliveryAssignment.findFirst({ where: { parcelId, societyId: ctx.societyId, status: "ASSIGNED" } });
        if (previous?.runnerUserId === runnerUserId) continue; // already with this runner
        if (previous) await tx.deliveryAssignment.update({ where: { id: previous.id }, data: { status: "CANCELLED" } });
      } else {
        assertTransition(parcel.status, "ASSIGNED");
      }

      await tx.deliveryAssignment.create({
        data: { societyId: ctx.societyId, parcelId, runnerUserId, assignedByUserId: ctx.userId, status: "ASSIGNED" },
      });
      await tx.parcel.update({ where: { id: parcelId }, data: { status: "ASSIGNED" } });
      await tx.parcelEvent.create({
        data: {
          societyId: ctx.societyId,
          parcelId,
          actorUserId: ctx.userId,
          eventType: reassign ? "RUNNER_REASSIGNED" : "RUNNER_ASSIGNED",
          fromStatus: parcel.status,
          toStatus: "ASSIGNED",
          metadata: { runnerUserId },
        },
      });
      if (!reassign) {
        await tx.notification.create({
          data: {
            societyId: ctx.societyId,
            userId: parcel.residentMembership.userId,
            parcelId,
            type: "RUNNER_ASSIGNED",
            title: "A runner is assigned to your parcel",
            body: `Your ${parcel.carrierName} parcel will be delivered during your chosen window.`,
          },
        });
      }
      await tx.auditLog.create({
        data: {
          societyId: ctx.societyId,
          actorUserId: ctx.userId,
          action: reassign ? "RUNNER_REASSIGNED" : "RUNNER_ASSIGNED",
          entityType: "Parcel",
          entityId: parcelId,
          metadata: { runnerUserId },
        },
      });
      changed += 1;
    }
  }, TX_OPTIONS);

  return { count: changed, runnerName: runner.user.name };
}

export async function unassignRunner(ctx: AuthContext, parcelIds: string[]): Promise<{ count: number }> {
  assertCan(ctx.role, "delivery:assign");
  const ids = normaliseIds(parcelIds);

  await db.$transaction(async (tx) => {
    for (const parcelId of ids) {
      await lockParcel(tx, ctx.societyId, parcelId);
      const parcel = await tx.parcel.findFirst({ where: { AND: [{ id: parcelId }, parcelScope(ctx)] } });
      if (!parcel) throw new AppError("NOT_FOUND");
      if (parcel.status !== "ASSIGNED") {
        throw new AppError("PARCEL_NOT_ELIGIBLE", `Parcel ${formatParcelCode(parcel.id)} has no runner to remove.`);
      }
      assertTransition("ASSIGNED", "SCHEDULED");

      await tx.deliveryAssignment.updateMany({
        where: { parcelId, societyId: ctx.societyId, status: "ASSIGNED" },
        data: { status: "CANCELLED" },
      });
      await tx.parcel.update({ where: { id: parcelId }, data: { status: "SCHEDULED" } });
      await tx.parcelEvent.create({
        data: {
          societyId: ctx.societyId,
          parcelId,
          actorUserId: ctx.userId,
          eventType: "RUNNER_UNASSIGNED",
          fromStatus: "ASSIGNED",
          toStatus: "SCHEDULED",
        },
      });
      await tx.auditLog.create({
        data: { societyId: ctx.societyId, actorUserId: ctx.userId, action: "RUNNER_UNASSIGNED", entityType: "Parcel", entityId: parcelId, metadata: {} },
      });
    }
  }, TX_OPTIONS);

  return { count: ids.length };
}
