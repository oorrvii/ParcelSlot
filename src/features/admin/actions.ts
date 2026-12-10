"use server";

import { revalidatePath } from "next/cache";
import { formText, runAsUser } from "@/features/shared/run-action";
import { activeSchema, addResidentSchema, addTeamSchema, createWindowsSchema, settingsSchema, updateWindowSchema } from "@/lib/validation/admin";
import { resetPasswordSchema } from "@/lib/validation/account";
import { firstErrors } from "@/lib/validation/parcel";
import { addResident, addTeamMember, resetPassword, setMembershipActive } from "@/server/services/people";
import { updateSocietySettings } from "@/server/services/settings";
import { createWindows, updateWindow } from "@/server/services/slots";

export type AdminFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  saved?: string;
  /** Echoed back after an error so the form keeps what was typed (never passwords). */
  values?: Record<string, string>;
};

const fields = (fd: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, formText(fd, k)]));

// ---------------------------------------------------------------- settings

export async function updateSettingsAction(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const values = fields(fd, ["name", "address", "bookingCutoffMinutes", "defaultSlotCapacity"]);
  const parsed = settingsSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error), values };

  const result = await runAsUser((ctx) => updateSocietySettings(ctx, parsed.data));
  if (!result.ok) return { error: result.message, values };

  revalidatePath("/", "layout");
  return { saved: "Settings saved.", values };
}

// ---------------------------------------------------------------- delivery windows

export async function createWindowsAction(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const values = fields(fd, ["fromDate", "toDate", "startTime", "endTime", "capacity"]);
  const parsed = createWindowsSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error), values };

  const result = await runAsUser((ctx) =>
    createWindows(ctx, {
      fromKey: parsed.data.fromDate,
      toKey: parsed.data.toDate,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      capacity: parsed.data.capacity,
    }),
  );
  if (!result.ok) return { error: result.message, values };

  revalidatePath("/admin", "layout");
  const { created, skipped } = result.value;
  return {
    saved: `${created} ${created === 1 ? "window" : "windows"} created${skipped > 0 ? `, ${skipped} already existed` : ""}.`,
    values,
  };
}

export async function updateWindowAction(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const parsed = updateWindowSchema.safeParse({
    slotId: formText(fd, "slotId"),
    capacity: formText(fd, "capacity"),
    isActive: formText(fd, "isActive") === "on",
  });
  if (!parsed.success) return { error: firstErrors(parsed.error)["capacity"] ?? "Check the details and try again." };

  const result = await runAsUser((ctx) => updateWindow(ctx, parsed.data.slotId, { capacity: parsed.data.capacity, isActive: parsed.data.isActive }));
  if (!result.ok) return { error: result.message };

  revalidatePath("/admin", "layout");
  return { saved: "Saved." };
}

// ---------------------------------------------------------------- people

export async function addResidentAction(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const raw = fields(fd, ["name", "email", "phone", "building", "flatNumber", "password"]);
  const { password: _omit, ...echo } = raw; // never echo a password back
  const parsed = addResidentSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error), values: echo };

  const result = await runAsUser((ctx) => addResident(ctx, parsed.data));
  if (!result.ok) return { error: result.message, values: echo };

  revalidatePath("/admin", "layout");
  return { saved: `${parsed.data.name} was added. Share the temporary password with them securely.` };
}

export async function addTeamMemberAction(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const raw = fields(fd, ["name", "email", "phone", "role", "password"]);
  const { password: _omit, ...echo } = raw;
  const parsed = addTeamSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error), values: echo };

  const result = await runAsUser((ctx) => addTeamMember(ctx, parsed.data));
  if (!result.ok) return { error: result.message, values: echo };

  revalidatePath("/admin", "layout");
  return { saved: `${parsed.data.name} was added. Share the temporary password with them securely.` };
}

export async function setMemberActiveAction(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const parsed = activeSchema.safeParse({ membershipId: formText(fd, "membershipId"), active: formText(fd, "active") });
  if (!parsed.success) return { error: "Something went wrong. Please try again." };

  const result = await runAsUser((ctx) => setMembershipActive(ctx, parsed.data.membershipId, parsed.data.active));
  if (!result.ok) return { error: result.message };

  revalidatePath("/admin", "layout");
  return { saved: parsed.data.active ? "Reactivated." : "Deactivated." };
}

export async function resetPasswordAction(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const parsed = resetPasswordSchema.safeParse({ membershipId: formText(fd, "membershipId"), password: formText(fd, "password") });
  if (!parsed.success) return { error: firstErrors(parsed.error)["password"] ?? "Something went wrong. Please try again." };

  const result = await runAsUser((ctx) => resetPassword(ctx, parsed.data.membershipId, parsed.data.password));
  if (!result.ok) return { error: result.message };

  revalidatePath("/admin", "layout");
  return { saved: "Password reset. Share the new temporary password with them securely." };
}
