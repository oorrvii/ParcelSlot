import { z } from "zod";

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters."),
    confirmPassword: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.confirmPassword !== v.newPassword) {
      ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "The two new passwords do not match." });
    }
  });

export const resetPasswordSchema = z.object({
  membershipId: z.string().uuid(),
  password: z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters."),
});
