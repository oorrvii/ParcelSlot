import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { OTP_MAX_ATTEMPTS, checkOtp, deriveOtpCode, hashOtp, verifyOtpHash, type OtpRecord } from "@/server/domain/otp";

const ORIGINAL = process.env.AUTH_SECRET;
const NOW = new Date("2026-11-17T10:00:00Z");

function record(overrides: Partial<OtpRecord> = {}): OtpRecord {
  const id = "otp-1";
  return {
    id,
    codeHash: hashOtp(id, deriveOtpCode(id)),
    expiresAt: new Date("2026-11-17T12:00:00Z"),
    attemptCount: 0,
    consumedAt: null,
    ...overrides,
  };
}

describe("delivery codes", () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = "unit-test-secret-at-least-16-chars";
  });
  afterEach(() => {
    process.env.AUTH_SECRET = ORIGINAL;
  });

  it("derives a stable 6-digit code per OTP id", () => {
    const code = deriveOtpCode("otp-1");
    expect(code).toMatch(/^\d{6}$/);
    expect(deriveOtpCode("otp-1")).toBe(code);
  });

  it("derives different codes for different ids and different secrets", () => {
    const codes = new Set(Array.from({ length: 20 }, (_, i) => deriveOtpCode(`otp-${i}`)));
    expect(codes.size).toBeGreaterThan(15);
    const before = deriveOtpCode("otp-1");
    process.env.AUTH_SECRET = "another-secret-also-16-chars";
    expect(deriveOtpCode("otp-1")).not.toBe(before);
  });

  it("stores only a keyed hash, never the code", () => {
    const id = "otp-1";
    const code = deriveOtpCode(id);
    const hash = hashOtp(id, code);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(code);
    expect(verifyOtpHash(id, code, hash)).toBe(true);
    expect(verifyOtpHash(id, "000000" === code ? "111111" : "000000", hash)).toBe(false);
    expect(verifyOtpHash("otp-2", code, hash)).toBe(false);
  });

  it("refuses to work without a usable AUTH_SECRET", () => {
    process.env.AUTH_SECRET = "replace-me";
    expect(() => deriveOtpCode("otp-1")).toThrow(/AUTH_SECRET/);
  });
});

describe("checkOtp", () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = "unit-test-secret-at-least-16-chars";
  });
  afterEach(() => {
    process.env.AUTH_SECRET = ORIGINAL;
  });

  const right = () => deriveOtpCode("otp-1");
  const wrong = () => (right() === "123456" ? "654321" : "123456");

  it("accepts the right code", () => {
    expect(checkOtp({ otp: record(), code: right(), now: NOW })).toBe("ok");
  });

  it("rejects a wrong code", () => {
    expect(checkOtp({ otp: record(), code: wrong(), now: NOW })).toBe("invalid");
  });

  it("rejects an expired code, even if correct", () => {
    expect(checkOtp({ otp: record({ expiresAt: new Date("2026-11-17T09:59:59Z") }), code: right(), now: NOW })).toBe("expired");
    expect(checkOtp({ otp: record({ expiresAt: NOW }), code: right(), now: NOW })).toBe("expired");
  });

  it("is single-use", () => {
    expect(checkOtp({ otp: record({ consumedAt: new Date("2026-11-17T09:00:00Z") }), code: right(), now: NOW })).toBe("consumed");
  });

  it("locks after too many attempts, even for the right code", () => {
    expect(checkOtp({ otp: record({ attemptCount: OTP_MAX_ATTEMPTS }), code: right(), now: NOW })).toBe("attempts_exceeded");
    expect(checkOtp({ otp: record({ attemptCount: OTP_MAX_ATTEMPTS - 1 }), code: right(), now: NOW })).toBe("ok");
  });
});
