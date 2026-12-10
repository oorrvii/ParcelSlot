import { z } from "zod";

export const importRowSchema = z.object({
  name: z.string().trim().min(2, "Enter a name.").max(80, "Keep the name under 80 characters."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(120),
  phone: z
    .string()
    .trim()
    .max(20, "Keep the phone number under 20 characters.")
    .optional()
    .transform((v) => (v === undefined || v === "" ? undefined : v))
    .refine((v) => v === undefined || /^[0-9+\-\s]{7,20}$/.test(v), "Use digits only, for example 9876543210."),
  building: z.string().trim().min(1, "Enter the building.").max(20, "Keep the building under 20 characters."),
  flatNumber: z
    .string()
    .trim()
    .min(1, "Enter the flat number.")
    .max(10, "Keep the flat number under 10 characters.")
    .regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers or dashes only."),
});

export type ImportRow = z.infer<typeof importRowSchema>;
