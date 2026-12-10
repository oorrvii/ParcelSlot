import { z } from "zod";
import { CATEGORY_VALUES } from "@/lib/format";

/** Empty string -> undefined, otherwise trimmed text with a max length. */
const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v === "" ? undefined : v));

export const createParcelSchema = z.object({
  residentMembershipId: z.string().uuid({ message: "Choose a resident from the search results." }),
  carrierName: z.string().trim().min(2, "Enter the carrier name.").max(60, "Keep the carrier name under 60 characters."),
  trackingNumber: z
    .string()
    .trim()
    .max(60, "Keep the tracking number under 60 characters.")
    .transform((v) => (v === "" ? undefined : v.replace(/\s+/g, "").toUpperCase())),
  category: z.enum(CATEGORY_VALUES, { errorMap: () => ({ message: "Choose a category." }) }),
  storageLocation: optionalText(60, "Keep the storage location under 60 characters."),
  description: optionalText(200, "Keep the note under 200 characters."),
});

export const updateIntakeSchema = z.object({
  parcelId: z.string().uuid(),
  storageLocation: optionalText(60, "Keep the storage location under 60 characters."),
  description: optionalText(200, "Keep the note under 200 characters."),
});

export const holdSchema = z.object({
  parcelId: z.string().uuid(),
  note: optionalText(200, "Keep the note under 200 characters."),
});

/** First error message per field, for inline form errors. */
export function firstErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}
