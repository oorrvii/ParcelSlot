import { z } from "zod";

export const createSocietySchema = z.object({
  name: z.string().trim().min(2, "Enter the society name.").max(80, "Keep the name under 80 characters."),
  address: z
    .string()
    .trim()
    .max(200, "Keep the address under 200 characters.")
    .transform((v) => (v === "" ? undefined : v)),
  adminName: z.string().trim().min(2, "Enter the admin's name.").max(80),
  adminEmail: z.string().trim().toLowerCase().email("Enter a valid email address.").max(120),
  adminPassword: z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters."),
  createWindows: z.boolean(),
});

export const societyActiveSchema = z.object({
  societyId: z.string().uuid(),
  active: z.enum(["true", "false"]).transform((v) => v === "true"),
});

export const societyAdminResetSchema = z.object({
  membershipId: z.string().uuid(),
  password: z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters."),
});
