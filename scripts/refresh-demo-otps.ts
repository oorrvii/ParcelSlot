/**
 * One-time helper for databases seeded before Phase 6: re-issues a delivery code for every
 * delivery that is currently "out for delivery", using the new code scheme.
 *   npm run otp:refresh
 * It prints the codes so you can try the runner flow. (Residents see their own code in the app.)
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { OTP_TTL_MINUTES, deriveOtpCode, hashOtp } from "../src/server/domain/otp";

const db = new PrismaClient();

async function main() {
  const assignments = await db.deliveryAssignment.findMany({
    where: { status: "IN_PROGRESS", parcel: { status: "OUT_FOR_DELIVERY" } },
    include: { parcel: { include: { flat: { include: { building: true } } } }, runner: { select: { email: true } } },
  });
  if (assignments.length === 0) console.log("No deliveries are out for delivery right now.");

  for (const a of assignments) {
    const otpId = randomUUID();
    const now = new Date();
    await db.$transaction([
      db.deliveryOtp.updateMany({ where: { parcelId: a.parcelId, consumedAt: null }, data: { consumedAt: now } }),
      db.deliveryOtp.create({
        data: {
          id: otpId,
          societyId: a.societyId,
          parcelId: a.parcelId,
          codeHash: hashOtp(otpId, deriveOtpCode(otpId)),
          expiresAt: new Date(now.getTime() + OTP_TTL_MINUTES * 60_000),
        },
      }),
    ]);
    const flat = `${a.parcel.flat.building.name}-${a.parcel.flat.flatNumber}`;
    console.log(`Flat ${flat} (runner ${a.runner.email}): code ${deriveOtpCode(otpId)}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
