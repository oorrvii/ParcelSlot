import type { ParcelStatus } from "@prisma/client";
import { AppError } from "@/lib/errors";

/**
 * The parcel lifecycle. Every status change in the app must pass through assertTransition().
 * DELIVERED is terminal.
 */
const ALLOWED: Record<ParcelStatus, readonly ParcelStatus[]> = {
  RECEIVED_AT_DESK: ["SCHEDULED", "ON_HOLD"],
  SCHEDULED: ["ASSIGNED", "RECEIVED_AT_DESK"], // back to the desk if the booking is cancelled
  ASSIGNED: ["OUT_FOR_DELIVERY", "SCHEDULED"], // back to scheduled if the runner is unassigned
  OUT_FOR_DELIVERY: ["DELIVERED", "FAILED"],
  FAILED: ["SCHEDULED", "RECEIVED_AT_DESK"], // rebooked, or returned to the desk
  ON_HOLD: ["RECEIVED_AT_DESK"],
  DELIVERED: [],
};

export function allowedTransitions(from: ParcelStatus): readonly ParcelStatus[] {
  return ALLOWED[from];
}

export function canTransition(from: ParcelStatus, to: ParcelStatus): boolean {
  return ALLOWED[from].includes(to);
}

export function assertTransition(from: ParcelStatus, to: ParcelStatus): void {
  if (!canTransition(from, to)) throw new AppError("INVALID_STATUS_TRANSITION");
}
