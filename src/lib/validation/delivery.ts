import { z } from "zod";
import { FAIL_REASONS } from "@/lib/delivery-reasons";

export const parcelIdsSchema = z
  .array(z.string().uuid())
  .min(1, "Select at least one parcel.")
  .max(50, "Select at most 50 parcels at a time.");

export const runnerIdSchema = z.string().uuid({ message: "Choose a runner." });

export const otpCodeSchema = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the resident.");

export const failSchema = z.object({
  assignmentId: z.string().uuid(),
  reason: z.enum(FAIL_REASONS, { errorMap: () => ({ message: "Choose a reason." }) }),
  note: z
    .string()
    .trim()
    .max(200, "Keep the note under 200 characters.")
    .transform((v) => (v === "" ? undefined : v)),
});
