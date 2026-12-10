/**
 * Delivery codes (OTP).
 *
 * ParcelSlot has no SMS/email provider yet, so the resident must be able to SEE the code in the app.
 * To keep codes out of the database in readable form we:
 *   - derive the 6-digit code from a server secret and the OTP row id (nothing readable is stored), and
 *   - store only a keyed hash (HMAC) of that code.
 * With a real SMS provider you would instead generate a random code, send it, and store only the hash.
 *
 * Codes expire, allow a limited number of attempts, and are single-use (consumedAt).
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const OTP_TTL_MINUTES = 180;
export const OTP_MAX_ATTEMPTS = 5;

function key(): Buffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16 || secret === "replace-me") {
    throw new Error("AUTH_SECRET is missing or too short. Set it in .env (at least 16 random characters).");
  }
  return createHmac("sha256", secret).update("parcelslot-otp-v1").digest();
}

export function deriveOtpCode(otpId: string): string {
  const digest = createHmac("sha256", key()).update(`code:${otpId}`).digest();
  return String(digest.readUInt32BE(0) % 1_000_000).padStart(6, "0");
}

export function hashOtp(otpId: string, code: string): string {
  return createHmac("sha256", key()).update(`hash:${otpId}:${code}`).digest("hex");
}

export function verifyOtpHash(otpId: string, code: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashOtp(otpId, code), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export type OtpRecord = { id: string; codeHash: string; expiresAt: Date; attemptCount: number; consumedAt: Date | null };
export type OtpCheck = "ok" | "consumed" | "expired" | "attempts_exceeded" | "invalid";

/** Pure decision logic. The caller is responsible for recording a failed attempt. */
export function checkOtp(input: { otp: OtpRecord; code: string; now?: Date }): OtpCheck {
  const { otp, code } = input;
  const now = input.now ?? new Date();
  if (otp.consumedAt) return "consumed";
  if (otp.expiresAt.getTime() <= now.getTime()) return "expired";
  if (otp.attemptCount >= OTP_MAX_ATTEMPTS) return "attempts_exceeded";
  return verifyOtpHash(otp.id, code, otp.codeHash) ? "ok" : "invalid";
}
