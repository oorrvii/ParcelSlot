"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formText, runAsPlatformOwner } from "@/features/shared/run-action";
import { changePasswordSchema } from "@/lib/validation/account";
import { createSocietySchema, societyActiveSchema, societyAdminResetSchema } from "@/lib/validation/platform";
import { firstErrors } from "@/lib/validation/parcel";
import { changePassword } from "@/server/services/auth";
import { createSociety, resetSocietyAdminPassword, setSocietyActive } from "@/server/services/platform";

export type PlatformFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  saved?: string;
  values?: Record<string, string>;
};

export async function createSocietyAction(_prev: PlatformFormState, fd: FormData): Promise<PlatformFormState> {
  const raw = {
    name: formText(fd, "name"),
    address: formText(fd, "address"),
    adminName: formText(fd, "adminName"),
    adminEmail: formText(fd, "adminEmail"),
    adminPassword: formText(fd, "adminPassword"),
    createWindows: formText(fd, "createWindows") === "on",
  };
  const { adminPassword: _omit, createWindows, ...echoText } = raw;
  const echo = { ...echoText, createWindows: createWindows ? "on" : "" };

  const parsed = createSocietySchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error), values: echo };

  const result = await runAsPlatformOwner((ctx) => createSociety(ctx, parsed.data));
  if (!result.ok) return { error: result.message, values: echo };

  revalidatePath("/platform", "layout");
  redirect(`/platform/societies/${result.value.societyId}?created=1`);
}

export async function setSocietyActiveAction(_prev: PlatformFormState, fd: FormData): Promise<PlatformFormState> {
  const parsed = societyActiveSchema.safeParse({ societyId: formText(fd, "societyId"), active: formText(fd, "active") });
  if (!parsed.success) return { error: "Something went wrong. Please try again." };

  const result = await runAsPlatformOwner((ctx) => setSocietyActive(ctx, parsed.data.societyId, parsed.data.active));
  if (!result.ok) return { error: result.message };

  revalidatePath("/platform", "layout");
  return { saved: parsed.data.active ? "Society reactivated." : "Society deactivated." };
}

export async function resetSocietyAdminPasswordAction(_prev: PlatformFormState, fd: FormData): Promise<PlatformFormState> {
  const parsed = societyAdminResetSchema.safeParse({ membershipId: formText(fd, "membershipId"), password: formText(fd, "password") });
  if (!parsed.success) return { error: firstErrors(parsed.error)["password"] ?? "Something went wrong. Please try again." };

  const result = await runAsPlatformOwner((ctx) => resetSocietyAdminPassword(ctx, parsed.data.membershipId, parsed.data.password));
  if (!result.ok) return { error: result.message };
  return { saved: "Password reset. Share the new temporary password with them securely." };
}

export type PlatformPasswordState = { error?: string; fieldErrors?: Record<string, string>; saved?: boolean };

export async function changePlatformPasswordAction(_prev: PlatformPasswordState, fd: FormData): Promise<PlatformPasswordState> {
  const parsed = changePasswordSchema.safeParse({
    currentPassword: formText(fd, "currentPassword"),
    newPassword: formText(fd, "newPassword"),
    confirmPassword: formText(fd, "confirmPassword"),
  });
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error) };

  const result = await runAsPlatformOwner((ctx) => changePassword({ userId: ctx.userId }, parsed.data.currentPassword, parsed.data.newPassword));
  if (!result.ok) return { error: result.message };
  return { saved: true };
}
