/**
 * Pure scheduling rules (no database), so they are easy to test.
 * Slot dates are stored as date-only values (UTC midnight); times are society-local (India, no DST).
 */
export const BOOKING_CUTOFF_MINUTES = 120;
const IST_OFFSET = "+05:30";

export function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** The exact instant a delivery window starts. */
export function slotStartInstant(date: Date, startTime: string): Date {
  return new Date(`${dateKey(date)}T${startTime}:00${IST_OFFSET}`);
}

/** True once bookings for a window are closed (cutoff passed, already started, or unreadable time). */
export function isPastCutoff(slotStart: Date, now: Date = new Date(), cutoffMinutes: number = BOOKING_CUTOFF_MINUTES): boolean {
  if (Number.isNaN(slotStart.getTime())) return true;
  return slotStart.getTime() - cutoffMinutes * 60_000 <= now.getTime();
}
