import type { ParcelCategory, ParcelStatus } from "@prisma/client";

/** MVP: single timezone. Later phases can read the society's own timezone. */
export const APP_TIMEZONE = "Asia/Kolkata";

export function formatParcelCode(id: string): string {
  return `PS-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export function formatFlatLabel(buildingName: string, flatNumber: string): string {
  return `${buildingName}-${flatNumber}`;
}

export function formatDateTime(date: Date, tz: string = APP_TIMEZONE): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: tz,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/** Slot dates are stored as date-only values (UTC midnight), so format them in UTC. */
export function formatSlotDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

function to12h(hhmm: string): string {
  const [hStr = "0", mStr = "00"] = hhmm.split(":");
  const h = Number(hStr);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

export function formatWindow(start: string, end: string): string {
  return `${to12h(start)} – ${to12h(end)}`;
}

export function greeting(now: Date = new Date()): string {
  const hour =
    Number(
      new Intl.DateTimeFormat("en-GB", { timeZone: APP_TIMEZONE, hour: "2-digit", hour12: false }).format(now),
    ) % 24;
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

function istYmd(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Midnight at the start of today in India (IST has no daylight saving). */
export function startOfTodayIST(now: Date = new Date()): Date {
  return new Date(`${istYmd(now)}T00:00:00+05:30`);
}

export function startOfMonthIST(now: Date = new Date()): Date {
  return new Date(`${istYmd(now).slice(0, 8)}01T00:00:00+05:30`);
}

const EVENT_LABELS: Record<string, string> = {
  PARCEL_RECEIVED: "Received at the desk",
  SLOT_BOOKED: "Delivery time chosen",
  RUNNER_ASSIGNED: "Runner assigned",
  DELIVERY_STARTED: "Out for delivery",
  DELIVERED: "Delivered",
  DELIVERY_FAILED: "Delivery attempt failed",
  PLACED_ON_HOLD: "Placed on hold",
  RELEASED_FROM_HOLD: "Released from hold",
  SLOT_RESCHEDULED: "Delivery time changed",
  SLOT_CANCELLED: "Delivery time cancelled",
  RUNNER_REASSIGNED: "Runner changed",
  RUNNER_UNASSIGNED: "Runner unassigned",
  INTAKE_DETAILS_UPDATED: "Parcel details updated",
};

export function eventLabel(eventType: string): string {
  return EVENT_LABELS[eventType] ?? eventType.replace(/_/g, " ").toLowerCase();
}

const NEXT_STEP: Record<ParcelStatus, string> = {
  RECEIVED_AT_DESK: "Needs a delivery time",
  SCHEDULED: "Waiting for a runner",
  ASSIGNED: "Runner assigned",
  OUT_FOR_DELIVERY: "On its way",
  DELIVERED: "Completed",
  FAILED: "Needs rescheduling",
  ON_HOLD: "Held at the desk",
};

export function nextStepText(status: ParcelStatus): string {
  return NEXT_STEP[status];
}

/** Plain list so client components don't need a runtime import from @prisma/client. */
export const CATEGORY_VALUES = [
  "DOCUMENT",
  "SMALL_PACKAGE",
  "MEDIUM_PACKAGE",
  "LARGE_PACKAGE",
  "FRAGILE",
  "GROCERY",
  "OTHER",
] as const satisfies readonly ParcelCategory[];

export function categoryLabel(category: ParcelCategory): string {
  const text = category.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Today's date in India as a date-only value (UTC midnight), matching how DeliverySlot.date is stored. */
export function todayDateIST(now: Date = new Date()): Date {
  return new Date(`${istYmd(now)}T00:00:00Z`);
}

/** Add (or subtract) whole days to a YYYY-MM-DD key. */
export function addDaysToKey(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function todayKeyIST(now: Date = new Date()): string {
  return istYmd(now);
}
