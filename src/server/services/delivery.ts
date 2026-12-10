import { randomUUID } from "node:crypto";
import type { AssignmentStatus, ParcelCategory, ParcelStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { AuthContext } from "@/lib/auth/types";
import { FAIL_REASON_LABELS, type FailReason } from "@/lib/delivery-reasons";
import { formatFlatLabel, formatParcelCode, formatSlotDate, formatWindow } from "@/lib/format";
import { assertCan } from "@/lib/permissions";
import { assertTransition } from "@/server/domain/parcel-status";
import { OTP_MAX_ATTEMPTS, OTP_TTL_MINUTES, checkOtp, deriveOtpCode, hashOtp, type OtpRecord } from "@/server/domain/otp";
import { lockParcel } from "@/server/services/locks";

const TX_OPTIONS = { timeout: 20_000, maxWait: 10_000 } as const;

// ---------------------------------------------------------------- reading (runner sees only own assignments)

export type RunnerTask = {
  assignmentId: string;
  assignmentStatus: AssignmentStatus;
  parcelId: string;
  parcelCode: string;
  flatLabel: string;
  carrierName: string;
  category: ParcelCategory;
  parcelStatus: ParcelStatus;
  dateKey: string | null;
  dateLabel: string | null;
  windowLabel: string | null;
  startTime: string | null;
  finishedAt: Date | null;
};

const taskInclude = {
  parcel: { include: { flat: { include: { building: true } }, currentSlot: true } },
} satisfies Prisma.DeliveryAssignmentInclude;

type AssignmentWithParcel = Awaited<ReturnType<typeof loadAssignments>>[number];

function loadAssignments(ctx: AuthContext, scope: "open" | "closed") {
  return db.deliveryAssignment.findMany({
    where: {
      societyId: ctx.societyId,
      runnerUserId: ctx.userId,
      status: scope === "open" ? { in: ["ASSIGNED", "IN_PROGRESS"] } : { in: ["COMPLETED", "FAILED"] },
    },
    include: taskInclude,
    orderBy: scope === "open" ? { assignedAt: "asc" } : { completedAt: "desc" },
    take: 100,
  });
}

function toTask(a: AssignmentWithParcel): RunnerTask {
  const slot = a.parcel.currentSlot;
  return {
    assignmentId: a.id,
    assignmentStatus: a.status,
    parcelId: a.parcelId,
    parcelCode: formatParcelCode(a.parcelId),
    flatLabel: formatFlatLabel(a.parcel.flat.building.name, a.parcel.flat.flatNumber),
    carrierName: a.parcel.carrierName,
    category: a.parcel.category,
    parcelStatus: a.parcel.status,
    dateKey: slot ? slot.date.toISOString().slice(0, 10) : null,
    dateLabel: slot ? formatSlotDate(slot.date) : null,
    windowLabel: slot ? formatWindow(slot.startTime, slot.endTime) : null,
    startTime: slot ? slot.startTime : null,
    finishedAt: a.completedAt,
  };
}

export async function listRunnerTasks(ctx: AuthContext, scope: "open" | "closed"): Promise<RunnerTask[]> {
  assertCan(ctx.role, "delivery:run:assigned");
  const tasks = (await loadAssignments(ctx, scope)).map(toTask);
  if (scope === "open") {
    tasks.sort((a, b) => `${a.dateKey ?? ""}${a.startTime ?? ""}${a.flatLabel}`.localeCompare(`${b.dateKey ?? ""}${b.startTime ?? ""}${b.flatLabel}`));
  }
  return tasks;
}

export type RunnerTaskDetail = RunnerTask & {
  storageLocation: string | null;
  note: string | null;
  startedAt: Date | null;
  attemptsLeft: number | null;
  codeExpiresAt: Date | null;
};

/** Residents' names and contact details are deliberately NOT included. */
export async function getRunnerTask(ctx: AuthContext, assignmentId: string): Promise<RunnerTaskDetail> {
  assertCan(ctx.role, "delivery:run:assigned");
  const a = await db.deliveryAssignment.findFirst({
    where: { id: assignmentId, societyId: ctx.societyId, runnerUserId: ctx.userId },
    include: taskInclude,
  });
  if (!a) throw new AppError("ASSIGNMENT_NOT_FOUND");

  let attemptsLeft: number | null = null;
  let codeExpiresAt: Date | null = null;
  if (a.status === "IN_PROGRESS") {
    const otp = await db.deliveryOtp.findFirst({
      where: { parcelId: a.parcelId, societyId: ctx.societyId, consumedAt: null },
      orderBy: { createdAt: "desc" },
    });
    if (otp) {
      attemptsLeft = Math.max(OTP_MAX_ATTEMPTS - otp.attemptCount, 0);
      codeExpiresAt = otp.expiresAt;
    }
  }

  return { ...toTask(a), storageLocation: a.parcel.storageLocation, note: a.parcel.description, startedAt: a.startedAt, attemptsLeft, codeExpiresAt };
}

// ---------------------------------------------------------------- shared lookup inside a transaction

async function ownAssignmentId(ctx: AuthContext, assignmentId: string): Promise<{ parcelId: string }> {
  const found = await db.deliveryAssignment.findFirst({
    where: { id: assignmentId, societyId: ctx.societyId, runnerUserId: ctx.userId },
    select: { parcelId: true },
  });
  if (!found) throw new AppError("ASSIGNMENT_NOT_FOUND");
  return found;
}

// ---------------------------------------------------------------- start

export async function startDelivery(ctx: AuthContext, assignmentId: string): Promise<void> {
  assertCan(ctx.role, "delivery:run:assigned");
  const { parcelId } = await ownAssignmentId(ctx, assignmentId);

  await db.$transaction(async (tx) => {
    await lockParcel(tx, ctx.societyId, parcelId);
    const assignment = await tx.deliveryAssignment.findFirst({
      where: { id: assignmentId, societyId: ctx.societyId, runnerUserId: ctx.userId },
      include: { parcel: { include: { residentMembership: { select: { userId: true } } } } },
    });
    if (!assignment) throw new AppError("ASSIGNMENT_NOT_FOUND");
    if (assignment.status !== "ASSIGNED") {
      throw new AppError("INVALID_STATUS_TRANSITION", "This delivery has already been started or closed.");
    }
    assertTransition(assignment.parcel.status, "OUT_FOR_DELIVERY");

    const now = new Date();
    await tx.deliveryAssignment.update({ where: { id: assignment.id }, data: { status: "IN_PROGRESS", startedAt: now } });
    await tx.parcel.update({ where: { id: parcelId }, data: { status: "OUT_FOR_DELIVERY" } });

    // One live code per parcel: retire any older ones, then issue a new one.
    await tx.deliveryOtp.updateMany({ where: { parcelId, societyId: ctx.societyId, consumedAt: null }, data: { consumedAt: now } });
    const otpId = randomUUID();
    await tx.deliveryOtp.create({
      data: {
        id: otpId,
        societyId: ctx.societyId,
        parcelId,
        codeHash: hashOtp(otpId, deriveOtpCode(otpId)),
        expiresAt: new Date(now.getTime() + OTP_TTL_MINUTES * 60_000),
      },
    });

    await tx.parcelEvent.create({
      data: {
        societyId: ctx.societyId,
        parcelId,
        actorUserId: ctx.userId,
        eventType: "DELIVERY_STARTED",
        fromStatus: "ASSIGNED",
        toStatus: "OUT_FOR_DELIVERY",
      },
    });
    await tx.notification.create({
      data: {
        societyId: ctx.societyId,
        userId: assignment.parcel.residentMembership.userId,
        parcelId,
        type: "DELIVERY_STARTED",
        title: "Your parcel is out for delivery",
        body: "Open the parcel in the app to see your delivery code. Share it with the runner only when you receive the parcel.",
      },
    });
    await tx.auditLog.create({
      data: { societyId: ctx.societyId, actorUserId: ctx.userId, action: "DELIVERY_STARTED", entityType: "Parcel", entityId: parcelId, metadata: { assignmentId } },
    });
  }, TX_OPTIONS);
}

// ---------------------------------------------------------------- complete with OTP

type CompleteOutcome = { kind: "ok" } | { kind: "invalid"; attemptsLeft: number };

export async function completeDelivery(ctx: AuthContext, assignmentId: string, rawCode: string): Promise<void> {
  assertCan(ctx.role, "delivery:complete:otp");
  const code = rawCode.trim();
  const { parcelId } = await ownAssignmentId(ctx, assignmentId);

  const outcome = await db.$transaction(async (tx): Promise<CompleteOutcome> => {
    await lockParcel(tx, ctx.societyId, parcelId);
    const assignment = await tx.deliveryAssignment.findFirst({
      where: { id: assignmentId, societyId: ctx.societyId, runnerUserId: ctx.userId },
      include: { parcel: { include: { residentMembership: { select: { userId: true } } } } },
    });
    if (!assignment) throw new AppError("ASSIGNMENT_NOT_FOUND");
    if (assignment.status !== "IN_PROGRESS" || assignment.parcel.status !== "OUT_FOR_DELIVERY") {
      throw new AppError("INVALID_STATUS_TRANSITION", "This delivery is not in progress.");
    }
    assertTransition("OUT_FOR_DELIVERY", "DELIVERED");

    // Lock the code row so parallel guesses queue up and cannot get around the attempt limit.
    const rows = await tx.$queryRaw<OtpRecord[]>`
      SELECT "id", "codeHash", "expiresAt", "attemptCount", "consumedAt"
      FROM "DeliveryOtp"
      WHERE "parcelId" = ${parcelId} AND "societyId" = ${ctx.societyId} AND "consumedAt" IS NULL
      ORDER BY "createdAt" DESC LIMIT 1 FOR UPDATE`;
    const otp = rows[0];
    if (!otp) throw new AppError("OTP_INVALID", "There is no active delivery code for this parcel. Ask the resident to open the app, or report an issue.");

    const now = new Date();
    const check = checkOtp({ otp, code, now });
    if (check === "expired") throw new AppError("OTP_EXPIRED");
    if (check === "attempts_exceeded") throw new AppError("OTP_ATTEMPTS_EXCEEDED");
    if (check === "consumed") throw new AppError("OTP_INVALID", "This code has already been used.");
    if (check === "invalid") {
      // Record the failed attempt. We return (not throw) so this write is committed.
      const used = otp.attemptCount + 1;
      await tx.deliveryOtp.update({ where: { id: otp.id }, data: { attemptCount: used } });
      return { kind: "invalid", attemptsLeft: Math.max(OTP_MAX_ATTEMPTS - used, 0) };
    }

    await tx.deliveryOtp.update({ where: { id: otp.id }, data: { consumedAt: now } });
    await tx.deliveryAssignment.update({ where: { id: assignment.id }, data: { status: "COMPLETED", completedAt: now } });
    await tx.parcel.update({ where: { id: parcelId }, data: { status: "DELIVERED" } });
    await tx.slotBooking.updateMany({ where: { parcelId, societyId: ctx.societyId, status: "ACTIVE" }, data: { status: "COMPLETED" } });
    await tx.parcelEvent.create({
      data: {
        societyId: ctx.societyId,
        parcelId,
        actorUserId: ctx.userId,
        eventType: "DELIVERED",
        fromStatus: "OUT_FOR_DELIVERY",
        toStatus: "DELIVERED",
      },
    });
    await tx.notification.create({
      data: {
        societyId: ctx.societyId,
        userId: assignment.parcel.residentMembership.userId,
        parcelId,
        type: "DELIVERED",
        title: "Your parcel was delivered",
        body: `Your ${assignment.parcel.carrierName} parcel has been delivered.`,
      },
    });
    await tx.auditLog.create({
      data: { societyId: ctx.societyId, actorUserId: ctx.userId, action: "DELIVERED", entityType: "Parcel", entityId: parcelId, metadata: { assignmentId } },
    });
    return { kind: "ok" };
  }, TX_OPTIONS);

  if (outcome.kind === "invalid") {
    if (outcome.attemptsLeft <= 0) throw new AppError("OTP_ATTEMPTS_EXCEEDED");
    throw new AppError("OTP_INVALID", `That code is not correct. ${outcome.attemptsLeft} ${outcome.attemptsLeft === 1 ? "attempt" : "attempts"} left.`);
  }
}

// ---------------------------------------------------------------- report an issue (failed attempt)

export async function failDelivery(ctx: AuthContext, assignmentId: string, reason: FailReason, note?: string): Promise<void> {
  assertCan(ctx.role, "delivery:run:assigned");
  const { parcelId } = await ownAssignmentId(ctx, assignmentId);

  await db.$transaction(async (tx) => {
    await lockParcel(tx, ctx.societyId, parcelId);
    const assignment = await tx.deliveryAssignment.findFirst({
      where: { id: assignmentId, societyId: ctx.societyId, runnerUserId: ctx.userId },
      include: { parcel: { include: { residentMembership: { select: { userId: true } } } } },
    });
    if (!assignment) throw new AppError("ASSIGNMENT_NOT_FOUND");
    if (assignment.status !== "IN_PROGRESS" || assignment.parcel.status !== "OUT_FOR_DELIVERY") {
      throw new AppError("INVALID_STATUS_TRANSITION", "Start the delivery before reporting an issue.");
    }
    assertTransition("OUT_FOR_DELIVERY", "FAILED");

    const now = new Date();
    await tx.deliveryAssignment.update({ where: { id: assignment.id }, data: { status: "FAILED", completedAt: now } });
    await tx.parcel.update({ where: { id: parcelId }, data: { status: "FAILED", currentSlotId: null } });
    await tx.slotBooking.updateMany({ where: { parcelId, societyId: ctx.societyId, status: "ACTIVE" }, data: { status: "CANCELLED", cancelledAt: now } });
    await tx.deliveryOtp.updateMany({ where: { parcelId, societyId: ctx.societyId, consumedAt: null }, data: { consumedAt: now } });

    const label = FAIL_REASON_LABELS[reason];
    await tx.parcelEvent.create({
      data: {
        societyId: ctx.societyId,
        parcelId,
        actorUserId: ctx.userId,
        eventType: "DELIVERY_FAILED",
        fromStatus: "OUT_FOR_DELIVERY",
        toStatus: "FAILED",
        note: note ? `${label}: ${note}` : label,
        metadata: { reason },
      },
    });
    await tx.notification.create({
      data: {
        societyId: ctx.societyId,
        userId: assignment.parcel.residentMembership.userId,
        parcelId,
        type: "DELIVERY_FAILED",
        title: "We could not deliver your parcel",
        body: "Please choose a new delivery time for your parcel.",
      },
    });
    await tx.auditLog.create({
      data: { societyId: ctx.societyId, actorUserId: ctx.userId, action: "DELIVERY_FAILED", entityType: "Parcel", entityId: parcelId, metadata: { assignmentId, reason } },
    });
  }, TX_OPTIONS);
}
