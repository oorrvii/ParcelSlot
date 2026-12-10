import type { ParcelStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { AuthContext } from "@/lib/auth/types";
import { formatFlatLabel, startOfMonthIST, startOfTodayIST } from "@/lib/format";
import { parcelScope } from "@/server/policies/parcel-scope";
import type { ParcelRow } from "@/features/parcels/types";

// Every query below goes through parcelScope(ctx): that is what keeps tenants and residents isolated.

const rowInclude = {
  flat: { include: { building: true } },
  residentMembership: { include: { user: { select: { name: true } } } },
} satisfies Prisma.ParcelInclude;

export async function listParcelRows(
  ctx: AuthContext,
  opts: { status?: ParcelStatus; q?: string; take?: number } = {},
): Promise<ParcelRow[]> {
  const q = opts.q?.trim();
  const searchFilter: Prisma.ParcelWhereInput = q
    ? {
        OR: [
          { carrierName: { contains: q, mode: "insensitive" as const } },
          { trackingNumber: { contains: q, mode: "insensitive" as const } },
          { flat: { flatNumber: { contains: q } } },
          { residentMembership: { user: { name: { contains: q, mode: "insensitive" as const } } } },
        ],
      }
    : {};

  const rows = await db.parcel.findMany({
    where: { AND: [parcelScope(ctx), opts.status ? { status: opts.status } : {}, searchFilter] },
    include: rowInclude,
    orderBy: { receivedAt: "desc" },
    take: Math.min(opts.take ?? 100, 200),
  });

  return rows.map((p) => ({
    id: p.id,
    carrierName: p.carrierName,
    trackingNumber: p.trackingNumber,
    status: p.status,
    receivedAt: p.receivedAt,
    flatLabel: formatFlatLabel(p.flat.building.name, p.flat.flatNumber),
    residentName: p.residentMembership.user.name,
  }));
}

export type ResidentOverview = {
  flatLabel: string | null;
  metrics: { awaiting: number; scheduled: number; outForDelivery: number; deliveredThisMonth: number };
  next: { id: string; carrierName: string; status: ParcelStatus; date: Date; startTime: string; endTime: string } | null;
  recent: ParcelRow[];
  activity: Array<{ id: string; eventType: string; createdAt: Date; parcelId: string }>;
};

export async function getResidentOverview(ctx: AuthContext): Promise<ResidentOverview> {
  const scope = parcelScope(ctx);

  const [flat, grouped, deliveredThisMonth, nextParcel, recent, events] = await Promise.all([
    ctx.flatId
      ? db.flat.findFirst({ where: { id: ctx.flatId, societyId: ctx.societyId }, include: { building: true } })
      : Promise.resolve(null),
    db.parcel.groupBy({ by: ["status"], where: scope, _count: { _all: true } }),
    db.parcelEvent.count({
      where: { societyId: ctx.societyId, eventType: "DELIVERED", createdAt: { gte: startOfMonthIST() }, parcel: scope },
    }),
    db.parcel.findFirst({
      where: {
        AND: [scope, { status: { in: ["SCHEDULED", "ASSIGNED", "OUT_FOR_DELIVERY"] }, currentSlotId: { not: null } }],
      },
      include: { currentSlot: true },
      orderBy: { currentSlot: { date: "asc" } },
    }),
    listParcelRows(ctx, { take: 6 }),
    db.parcelEvent.findMany({
      where: { societyId: ctx.societyId, parcel: scope },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  const count = (s: ParcelStatus) => grouped.find((g) => g.status === s)?._count._all ?? 0;

  return {
    flatLabel: flat ? formatFlatLabel(flat.building.name, flat.flatNumber) : null,
    metrics: {
      awaiting: count("RECEIVED_AT_DESK"),
      scheduled: count("SCHEDULED") + count("ASSIGNED"),
      outForDelivery: count("OUT_FOR_DELIVERY"),
      deliveredThisMonth,
    },
    next:
      nextParcel && nextParcel.currentSlot
        ? {
            id: nextParcel.id,
            carrierName: nextParcel.carrierName,
            status: nextParcel.status,
            date: nextParcel.currentSlot.date,
            startTime: nextParcel.currentSlot.startTime,
            endTime: nextParcel.currentSlot.endTime,
          }
        : null,
    recent,
    activity: events.map((e) => ({ id: e.id, eventType: e.eventType, createdAt: e.createdAt, parcelId: e.parcelId })),
  };
}

export type AdminOverview = {
  receivedToday: number;
  awaitingScheduling: number;
  scheduled: number;
  outForDelivery: number;
  deliveredToday: number;
  failed: number;
  awaitingRows: ParcelRow[];
};

export async function getAdminOverview(ctx: AuthContext): Promise<AdminOverview> {
  const scope = parcelScope(ctx);
  const today = startOfTodayIST();
  const countStatus = (status: ParcelStatus | ParcelStatus[]) =>
    db.parcel.count({ where: { AND: [scope, { status: Array.isArray(status) ? { in: status } : status }] } });

  const [receivedToday, awaitingScheduling, scheduled, outForDelivery, deliveredToday, failed, awaitingRows] = await Promise.all([
    db.parcel.count({ where: { AND: [scope, { receivedAt: { gte: today } }] } }),
    countStatus("RECEIVED_AT_DESK"),
    countStatus(["SCHEDULED", "ASSIGNED"]),
    countStatus("OUT_FOR_DELIVERY"),
    db.parcelEvent.count({
      where: { societyId: ctx.societyId, eventType: "DELIVERED", createdAt: { gte: today }, parcel: scope },
    }),
    countStatus("FAILED"),
    listParcelRows(ctx, { status: "RECEIVED_AT_DESK", take: 8 }),
  ]);

  return { receivedToday, awaitingScheduling, scheduled, outForDelivery, deliveredToday, failed, awaitingRows };
}
