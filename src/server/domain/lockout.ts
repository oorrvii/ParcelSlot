export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

export function isLocked(lockedUntil: Date | null, now: Date = new Date()): boolean {
  return lockedUntil !== null && lockedUntil.getTime() > now.getTime();
}

export function lockUntil(now: Date = new Date()): Date {
  return new Date(now.getTime() + LOCK_MINUTES * 60_000);
}
