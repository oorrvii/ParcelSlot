import { db } from "@/lib/db";
import type { AuthContext } from "@/lib/auth/types";
import { addDaysToKey, formatFlatLabel, formatParcelCode, startOfTodayIST, todayDateIST, todayKeyIST } from "@/lib/format";
import { assertCan } from "@/lib/permissions";
import { average, bucketByDay, dayKeysEnding, percent, shortDayLabel, successRate } from "@/server/domain/analytics";
import { parcelScope } from "@/server/policies/parcel-scope";

const COUNTED = ["ACTIVE", "COMPLETED"] as const; // cancelled bookings don't use capacity
const ROW_LIMIT = 10_000;

function periodStart(fromKey: string): Date {
  return new Date(`${fromKey}T00:00:00+05:30`);
}

// ---------------------------------------------------------------- today (overview tiles)

export type TodayMetrics = {
  receivedToday: number;
  awaitingScheduling: number;
  scheduledToday: number;
  deliveredToday: number;
  failedAwaitingReschedule: number;
  utilizationToday: number | null;
  successRate7d: number | null;
};

export async function getTodayMetrics(ctx: AuthContext): Promise<TodayMetrics> {
  assertCan(ctx.role, "reports:read");
  const scope = parcelScope(ctx);
  const dayStart = startOfTodayIST();
  const weekStart = periodStart(addDaysToKey(todayKeyIST(), -6));
  const today = todayDateIST();

  const [receivedToday, awaiting, failedNow, scheduledToday, deliveredToday, slotsToday, delivered7, failed7] = await Promise.all([
    db.parcel.count({ where: { AND: [scope, { receivedAt: { gte: dayStart } }] } }),
    db.parcel.count({ where: { AND: [scope, { status: "RECEIVED_AT_DESK" }] } }),
    db.parcel.count({ where: { AND: [scope, { status: "FAILED" }] } }),
    db.slotBooking.count({ where: { societyId: ctx.societyId, status: "ACTIVE", slot: { date: today } } }),
    db.parcelEvent.count({ where: { societyId: ctx.societyId, eventType: "DELIVERED", createdAt: { gte: dayStart }, parcel: scope } }),
    db.deliverySlot.findMany({
      where: { societyId: ctx.societyId, isActive: true, date: today },
      select: { capacity: true, _count: { select: { bookings: { where: { status: { in: [...COUNTED] } } } } } },
    }),
    db.parcelEvent.count({ where: { societyId: ctx.societyId, eventType: "DELIVERED", createdAt: { gte: weekStart }, parcel: scope } }),
    db.parcelEvent.count({ where: { societyId: ctx.societyId, eventType: "DELIVERY_FAILED", createdAt: { gte: weekStart }, parcel: scope } }),
  ]);

  const capacity = slotsToday.reduce((s, x) => s + x.capacity, 0);
  const booked = slotsToday.reduce((s, x) => s + x._count.bookings, 0);

  return {
    receivedToday,
    awaitingScheduling: awaiting,
    scheduledToday,
    deliveredToday,
    failedAwaitingReschedule: failedNow,
    utilizationToday: percent(booked, capacity),
    successRate7d: successRate(delivered7, failed7),
  };
}

// ---------------------------------------------------------------- report for a period

export type ReportData = {
  days: number;
  fromKey: string;
  toKey: string;
  keys: string[];
  categories: string[];
  received: number[];
  delivered: number[];
  failed: number[];
  totals: { received: number; delivered: number; failed: number; successRate: number | null; avgHoursToDeliver: number | null };
  utilization: Array<{ windowLabel: string; capacity: number; booked: number; pct: number }>;
  utilizationOverall: number | null;
};

export async function getReport(ctx: AuthContext, days: number): Promise<ReportData> {
  assertCan(ctx.role, "reports:read");
  const toKey = todayKeyIST();
  const keys = dayKeysEnding(toKey, days);
  const fromKey = keys[0]!;
  const start = periodStart(fromKey);
  const scope = parcelScope(ctx);

  const [parcels, events, slots] = await Promise.all([
    db.parcel.findMany({ where: { AND: [scope, { receivedAt: { gte: start } }] }, select: { receivedAt: true }, take: ROW_LIMIT }),
    db.parcelEvent.findMany({
      where: { societyId: ctx.societyId, eventType: { in: ["DELIVERED", "DELIVERY_FAILED"] }, createdAt: { gte: start }, parcel: scope },
      select: { eventType: true, createdAt: true, parcel: { select: { receivedAt: true } } },
      take: ROW_LIMIT,
    }),
    db.deliverySlot.findMany({
      where: {
        societyId: ctx.societyId,
        isActive: true,
        date: { gte: new Date(`${fromKey}T00:00:00Z`), lte: new Date(`${toKey}T00:00:00Z`) },
      },
      select: { startTime: true, endTime: true, capacity: true, _count: { select: { bookings: { where: { status: { in: [...COUNTED] } } } } } },
    }),
  ]);

  const deliveredEvents = events.filter((e) => e.eventType === "DELIVERED");
  const failedEvents = events.filter((e) => e.eventType === "DELIVERY_FAILED");

  const received = bucketByDay(parcels.map((p) => p.receivedAt), keys);
  const delivered = bucketByDay(deliveredEvents.map((e) => e.createdAt), keys);
  const failed = bucketByDay(failedEvents.map((e) => e.createdAt), keys);
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

  const hours = deliveredEvents
    .filter((e) => keys.includes(todayKeyIST(e.createdAt)))
    .map((e) => (e.createdAt.getTime() - e.parcel.receivedAt.getTime()) / 3_600_000)
    .filter((h) => h >= 0);

  // Utilization per time window (e.g. all "9:00-11:00" windows in the period together).
  const byWindow = new Map<string, { start: string; end: string; capacity: number; booked: number }>();
  for (const s of slots) {
    const key = `${s.startTime}-${s.endTime}`;
    const w = byWindow.get(key) ?? { start: s.startTime, end: s.endTime, capacity: 0, booked: 0 };
    w.capacity += s.capacity;
    w.booked += s._count.bookings;
    byWindow.set(key, w);
  }
  const utilization = [...byWindow.values()]
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((w) => ({ windowLabel: `${w.start}–${w.end}`, capacity: w.capacity, booked: w.booked, pct: percent(w.booked, w.capacity) ?? 0 }));
  const capTotal = utilization.reduce((s, w) => s + w.capacity, 0);
  const bookedTotal = utilization.reduce((s, w) => s + w.booked, 0);

  const avg = average(hours);
  return {
    days,
    fromKey,
    toKey,
    keys,
    categories: keys.map(shortDayLabel),
    received,
    delivered,
    failed,
    totals: {
      received: sum(received),
      delivered: sum(delivered),
      failed: sum(failed),
      successRate: successRate(sum(delivered), sum(failed)),
      avgHoursToDeliver: avg === null ? null : Math.round(avg * 10) / 10,
    },
    utilization,
    utilizationOverall: percent(bookedTotal, capTotal),
  };
}

// ---------------------------------------------------------------- CSV export (no resident names)

export async function getParcelExportRows(ctx: AuthContext, days: number): Promise<Array<Array<string | null>>> {
  assertCan(ctx.role, "reports:read");
  const start = periodStart(dayKeysEnding(todayKeyIST(), days)[0]!);
  const parcels = await db.parcel.findMany({
    where: { AND: [parcelScope(ctx), { receivedAt: { gte: start } }] },
    include: { flat: { include: { building: true } } },
    orderBy: { receivedAt: "desc" },
    take: ROW_LIMIT,
  });
  return parcels.map((p) => [
    formatParcelCode(p.id),
    p.receivedAt.toISOString(),
    p.carrierName,
    p.trackingNumber,
    p.category,
    p.status,
    formatFlatLabel(p.flat.building.name, p.flat.flatNumber),
  ]);
}
