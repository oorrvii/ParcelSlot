import { z } from "zod";

/** Whole number typed into a text/number field. Empty or non-numeric input is an error (not 0). */
const wholeNumber = (min: number, max: number, what: string) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, `Enter a whole number for ${what}.`)
    .transform(Number)
    .pipe(z.number().min(min, `${what} must be at least ${min}.`).max(max, `${what} must be at most ${max}.`));

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v === "" ? undefined : v));

const timeText = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 09:00.");
const dateText = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.");

export const settingsSchema = z.object({
  name: z.string().trim().min(2, "Enter the society name.").max(80, "Keep the name under 80 characters."),
  address: optionalText(200, "Keep the address under 200 characters."),
  bookingCutoffMinutes: wholeNumber(0, 10080, "the booking cutoff"),
  defaultSlotCapacity: wholeNumber(1, 100, "the default capacity"),
});

export const createWindowsSchema = z
  .object({
    fromDate: dateText,
    toDate: dateText,
    startTime: timeText,
    endTime: timeText,
    capacity: wholeNumber(1, 100, "the capacity"),
  })
  .superRefine((v, ctx) => {
    if (v.endTime <= v.startTime) ctx.addIssue({ code: "custom", path: ["endTime"], message: "The end time must be after the start time." });
    if (v.toDate < v.fromDate) ctx.addIssue({ code: "custom", path: ["toDate"], message: "The last date must not be before the first date." });
    const days = (Date.parse(`${v.toDate}T00:00:00Z`) - Date.parse(`${v.fromDate}T00:00:00Z`)) / 86_400_000;
    if (days > 30) ctx.addIssue({ code: "custom", path: ["toDate"], message: "Create at most 31 days at a time." });
  });

export const updateWindowSchema = z.object({
  slotId: z.string().uuid(),
  capacity: wholeNumber(1, 100, "the capacity"),
  isActive: z.boolean(),
});

const personFields = {
  name: z.string().trim().min(2, "Enter a name.").max(80, "Keep the name under 80 characters."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(120),
  phone: z
    .string()
    .trim()
    .max(20)
    .transform((v) => (v === "" ? undefined : v))
    .refine((v) => v === undefined || /^[0-9+\-\s]{7,20}$/.test(v), "Use digits only, for example 9876543210."),
  password: z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters."),
};

export const addResidentSchema = z.object({
  ...personFields,
  building: z.string().trim().min(1, "Enter the building.").max(20, "Keep the building under 20 characters."),
  flatNumber: z
    .string()
    .trim()
    .min(1, "Enter the flat number.")
    .max(10, "Keep the flat number under 10 characters.")
    .regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers or dashes only."),
});

export const addTeamSchema = z.object({
  ...personFields,
  role: z.enum(["RECEIVING_STAFF", "RUNNER"], { errorMap: () => ({ message: "Choose a role." }) }),
});

export const activeSchema = z.object({
  membershipId: z.string().uuid(),
  active: z.enum(["true", "false"]).transform((v) => v === "true"),
});
