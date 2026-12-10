import { Prisma } from "@prisma/client";
import type { ParcelCategory, ParcelStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { AuthContext } from "@/lib/auth/types";
import { formatFlatLabel } from "@/lib/format";
import { assertCan, can } from "@/lib/permissions";
import { deriveOtpCode, verifyOtpHash } from "@/server/domain/otp";
import { assertTransition } from "@/server/domain/parcel-status";
import { getParcelForContext } from "@/server/policies/parcel-access";
import { parcelScope } from "@/server/policies/parcel-scope";

// ---------------------------------------------------------------- resident search

export type ResidentOption = { membershipId: string; name: string; flatLabel: string };

/** Receiving staff only. Returns just what the desk needs: name and flat (no email or phone). */
export async function searchResidents(ctx: AuthContext, query: string): Promise<ResidentOption[]> {
  assertCan(ctx.role, "parcel:intake");
  const q = query.trim().slice(0, 60);
  if (q.length < 1) return [];

  // "A-101", "A 101" or "A101" -> building + flat number
  const flatMatch = q.match(/^([A-Za-z]+)[\s-]*(\d+)$/);
  const or: Prisma.SocietyMembershipWhereInput[] = [
    { user: { name: { contains: q, mode: "insensitive" as const } } },
    { flat: { flatNumber: { contains: q } } },
  ];
  if (flatMatch) {
    or.push({
      flat: { flatNumber: flatMatch[2]!, building: { name: { equals: flatMatch[1]!, mode: "insensitive" as const } } },
    });
  }

  const rows = await db.societyMembership.findMany({
    where: {
      societyId: ctx.societyId,
      role: "RESIDENT",
      isActive: true,
      user: { isActive: true },
      flat: { societyId: ctx.societyId, isActive: true },
      OR: or,
    },
    include: { user: { select: { name: true } }, flat: { include: { building: true } } },
    orderBy: { user: { name: "asc" } },
    take: 8,
  });

  return rows.flatMap((m) =>
    m.flat ? [{ membershipId: m.id, name: m.user.name, flatLabel: formatFlatLabel(m.flat.building.name, m.flat.flatNumber) }] : [],
  );
}

// ---------------------------------------------------------------- intake

export type CreateParcelInput = {
  residentMembershipId: string;
  carrierName: string;
  trackingNumber?: string | undefined;
  category: ParcelCategory;
  storageLocation?: string | undefined;
  description?: string | undefined;
};

const DUPLICATE_TRACKING = "A parcel with this tracking number is already registered.";

export async function createParcel(
  ctx: AuthContext,
  input: CreateParcelInput,
): Promise<{ parcelId: string; residentName: string; flatLabel: string }> {
  assertCan(ctx.role, "parcel:intake");

  // Never trust the client: the resident must be an active resident of THIS society.
  const resident = await db.societyMembership.findFirst({
    where: {
      id: input.residentMembershipId,
      societyId: ctx.societyId,
      role: "RESIDENT",
      isActive: true,
      user: { isActive: true },
      flat: { societyId: ctx.societyId, isActive: true },
    },
    include: { user: { select: { name: true } }, flat: { include: { building: true } } },
  });
  if (!resident || !resident.flat) {
    throw new AppError("NOT_FOUND", "We could not find that resident in your society.");
  }
  const flat = resident.flat;

  if (input.trackingNumber) {
    const dup = await db.parcel.findFirst({
      where: { societyId: ctx.societyId, trackingNumber: input.trackingNumber },
      select: { id: true },
    });
    if (dup) throw new AppError("VALIDATION_ERROR", DUPLICATE_TRACKING);
  }

  try {
    const parcel = await db.$transaction(async (tx) => {
      const created = await tx.parcel.create({
        data: {
          societyId: ctx.societyId,
          residentMembershipId: resident.id,
          flatId: flat.id,
          carrierName: input.carrierName,
          trackingNumber: input.trackingNumber ?? null,
          category: input.category,
          description: input.description ?? null,
          storageLocation: input.storageLocation ?? null,
          status: "RECEIVED_AT_DESK",
          receivedByUserId: ctx.userId,
        },
      });
      await tx.parcelEvent.create({
        data: {
          societyId: ctx.societyId,
          parcelId: created.id,
          actorUserId: ctx.userId,
          eventType: "PARCEL_RECEIVED",
          fromStatus: null,
          toStatus: "RECEIVED_AT_DESK",
        },
      });
      await tx.notification.create({
        data: {
          societyId: ctx.societyId,
          userId: resident.userId,
          parcelId: created.id,
          type: "PARCEL_RECEIVED",
          title: "Parcel received at the desk",
          body: `A ${input.carrierName} parcel has arrived for your flat.`,
        },
      });
      await tx.auditLog.create({
        data: {
          societyId: ctx.societyId,
          actorUserId: ctx.userId,
          action: "PARCEL_INTAKE",
          entityType: "Parcel",
          entityId: created.id,
          metadata: { carrierName: input.carrierName, category: input.category, hasTracking: Boolean(input.trackingNumber) },
        },
      });
      return created;
    });

    return {
      parcelId: parcel.id,
      residentName: resident.user.name,
      flatLabel: formatFlatLabel(flat.building.name, flat.flatNumber),
    };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new AppError("VALIDATION_ERROR", DUPLICATE_TRACKING);
    }
    throw e;
  }
}

export async function updateIntakeDetails(
  ctx: AuthContext,
  parcelId: string,
  input: { storageLocation?: string | undefined; description?: string | undefined },
): Promise<void> {
  assertCan(ctx.role, "parcel:update:intake");
  const parcel = await getParcelForContext(ctx, parcelId);
  if (parcel.status === "DELIVERED") {
    throw new AppError("PARCEL_NOT_ELIGIBLE", "Delivered parcels can no longer be edited.");
  }

  await db.$transaction(async (tx) => {
    await tx.parcel.update({
      where: { id: parcel.id },
      data: { storageLocation: input.storageLocation ?? null, description: input.description ?? null },
    });
    await tx.parcelEvent.create({
      data: {
        societyId: ctx.societyId,
        parcelId: parcel.id,
        actorUserId: ctx.userId,
        eventType: "INTAKE_DETAILS_UPDATED",
      },
    });
    await tx.auditLog.create({
      data: {
        societyId: ctx.societyId,
        actorUserId: ctx.userId,
        action: "PARCEL_DETAILS_UPDATED",
        entityType: "Parcel",
        entityId: parcel.id,
        metadata: {},
      },
    });
  });
}

// ---------------------------------------------------------------- hold / release

async function changeStatus(
  ctx: AuthContext,
  parcelId: string,
  to: ParcelStatus,
  opts: { eventType: string; auditAction: string; note?: string | undefined; notify: { title: string; body: string } },
): Promise<void> {
  assertCan(ctx.role, "parcel:update:intake");
  const parcel = await getParcelForContext(ctx, parcelId);
  assertTransition(parcel.status, to);

  const resident = await db.societyMembership.findFirst({
    where: { id: parcel.residentMembershipId, societyId: ctx.societyId },
    select: { userId: true },
  });

  await db.$transaction(async (tx) => {
    // Conditional update: if someone else changed the status meanwhile, nothing is written.
    const res = await tx.parcel.updateMany({
      where: { id: parcel.id, societyId: ctx.societyId, status: parcel.status },
      data: { status: to },
    });
    if (res.count !== 1) throw new AppError("INVALID_STATUS_TRANSITION");

    await tx.parcelEvent.create({
      data: {
        societyId: ctx.societyId,
        parcelId: parcel.id,
        actorUserId: ctx.userId,
        eventType: opts.eventType,
        fromStatus: parcel.status,
        toStatus: to,
        note: opts.note ?? null,
      },
    });
    if (resident) {
      await tx.notification.create({
        data: {
          societyId: ctx.societyId,
          userId: resident.userId,
          parcelId: parcel.id,
          type: opts.eventType,
          title: opts.notify.title,
          body: opts.notify.body,
        },
      });
    }
    await tx.auditLog.create({
      data: {
        societyId: ctx.societyId,
        actorUserId: ctx.userId,
        action: opts.auditAction,
        entityType: "Parcel",
        entityId: parcel.id,
        metadata: { from: parcel.status, to },
      },
    });
  });
}

export function placeOnHold(ctx: AuthContext, parcelId: string, note?: string): Promise<void> {
  return changeStatus(ctx, parcelId, "ON_HOLD", {
    eventType: "PLACED_ON_HOLD",
    auditAction: "PARCEL_HOLD",
    note,
    notify: { title: "Your parcel is on hold", body: "A parcel for your flat has been placed on hold at the desk." },
  });
}

export function releaseFromHold(ctx: AuthContext, parcelId: string, note?: string): Promise<void> {
  return changeStatus(ctx, parcelId, "RECEIVED_AT_DESK", {
    eventType: "RELEASED_FROM_HOLD",
    auditAction: "PARCEL_RELEASE",
    note,
    notify: { title: "Your parcel is back at the desk", body: "The hold on your parcel has been lifted." },
  });
}

// ---------------------------------------------------------------- detail

export type ParcelDetail = {
  id: string;
  carrierName: string;
  trackingNumber: string | null;
  category: ParcelCategory;
  description: string | null;
  status: ParcelStatus;
  receivedAt: Date;
  flatLabel: string;
  /** Staff and admin only. */
  residentName: string | null;
  storageLocation: string | null;
  receivedByName: string | null;
  slot: { date: Date; startTime: string; endTime: string } | null;
  events: Array<{ id: string; eventType: string; createdAt: Date; note: string | null; actorName: string | null }>;
  staffView: boolean;
  /** Only the owning resident, only while the parcel is out for delivery. */
  deliveryCode: string | null;
};

export async function getParcelDetail(ctx: AuthContext, parcelId: string): Promise<ParcelDetail> {
  const parcel = await db.parcel.findFirst({
    where: { AND: [{ id: parcelId }, parcelScope(ctx)] },
    include: {
      flat: { include: { building: true } },
      residentMembership: { include: { user: { select: { name: true } } } },
      receivedBy: { select: { name: true } },
      currentSlot: true,
      events: { orderBy: { createdAt: "asc" }, include: { actor: { select: { name: true } } } },
    },
  });
  if (!parcel) throw new AppError("NOT_FOUND");

  // Residents never see who handled their parcel, or where it sits on the shelf.
  const staffView = can(ctx.role, "parcel:read:society");

  let deliveryCode: string | null = null;
  if (ctx.role === "RESIDENT" && parcel.status === "OUT_FOR_DELIVERY") {
    const otp = await db.deliveryOtp.findFirst({
      where: { parcelId: parcel.id, societyId: ctx.societyId, consumedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      select: { id: true, codeHash: true },
    });
    if (otp) {
      const code = deriveOtpCode(otp.id);
      if (verifyOtpHash(otp.id, code, otp.codeHash)) deliveryCode = code;
    }
  }

  return {
    id: parcel.id,
    carrierName: parcel.carrierName,
    trackingNumber: parcel.trackingNumber,
    category: parcel.category,
    description: parcel.description,
    status: parcel.status,
    receivedAt: parcel.receivedAt,
    flatLabel: formatFlatLabel(parcel.flat.building.name, parcel.flat.flatNumber),
    residentName: staffView ? parcel.residentMembership.user.name : null,
    storageLocation: staffView ? parcel.storageLocation : null,
    receivedByName: staffView ? parcel.receivedBy.name : null,
    slot: parcel.currentSlot
      ? { date: parcel.currentSlot.date, startTime: parcel.currentSlot.startTime, endTime: parcel.currentSlot.endTime }
      : null,
    events: parcel.events.map((e) => ({
      id: e.id,
      eventType: e.eventType,
      createdAt: e.createdAt,
      note: staffView ? e.note : null,
      actorName: staffView ? (e.actor?.name ?? null) : null,
    })),
    staffView,
    deliveryCode,
  };
}
