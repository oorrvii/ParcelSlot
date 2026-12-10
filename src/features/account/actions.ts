"use server";

import { formText, runAsUser } from "@/features/shared/run-action";
import { changePasswordSchema } from "@/lib/validation/account";
import { firstErrors } from "@/lib/validation/parcel";
import { changePassword } from "@/server/services/auth";

export type PasswordState = { error?: string; fieldErrors?: Record<string, string>; saved?: boolean };

export async function changePasswordAction(_prev: PasswordState, fd: FormData): Promise<PasswordState> {
  const parsed = changePasswordSchema.safeParse({
    currentPassword: formText(fd, "currentPassword"),
    newPassword: formText(fd, "newPassword"),
    confirmPassword: formText(fd, "confirmPassword"),
  });
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error) };

  const result = await runAsUser((ctx) => changePassword(ctx, parsed.data.currentPassword, parsed.data.newPassword));
  if (!result.ok) return { error: result.message };
  return { saved: true };
}
