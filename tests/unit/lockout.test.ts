import { describe, expect, it } from "vitest";
import { LOCK_MINUTES, MAX_FAILED_LOGINS, isLocked, lockUntil } from "@/server/domain/lockout";

describe("lockout rules", () => {
  const now = new Date("2026-11-18T10:00:00Z");

  it("is not locked without a lock time or once it has passed", () => {
    expect(isLocked(null, now)).toBe(false);
    expect(isLocked(new Date("2026-11-18T09:59:59Z"), now)).toBe(false);
    expect(isLocked(now, now)).toBe(false);
  });

  it("is locked until the lock time", () => {
    expect(isLocked(new Date("2026-11-18T10:00:01Z"), now)).toBe(true);
  });

  it("locks for the configured number of minutes", () => {
    expect(MAX_FAILED_LOGINS).toBe(5);
    expect(lockUntil(now).getTime() - now.getTime()).toBe(LOCK_MINUTES * 60_000);
  });
});
