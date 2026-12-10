"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formText, runAsUser } from "@/features/shared/run-action";
import { firstErrors } from "@/lib/validation/parcel";
import { failSchema, otpCodeSchema, parcelIdsSchema, runnerIdSchema } from "@/lib/validation/delivery";
import { completeDelivery, failDelivery, startDelivery } from "@/server/services/delivery";
import { assignRunner, unassignRunner } from "@/server/services/operations";
import { z } from "zod";

export type BoardState = { error?: string; message?: string };
export type TaskState = { error?: string };

const idSchema = z.string().uuid();

// ---------------------------------------------------------------- admin: schedule board

export async function boardAction(_prev: BoardState, formData: FormData): Promise<BoardState> {
  const intent = formText(formData, "intent");
  const rawIds = formData.getAll("parcelId").filter((v): v is string => typeof v === "string");

  const ids = parcelIdsSchema.safeParse(rawIds);
  if (!ids.success) return { error: ids.error.issues[0]?.message ?? "Select at least one parcel." };

  if (intent === "unassign") {
    const result = await runAsUser((ctx) => unassignRunner(ctx, ids.data));
    if (!result.ok) return { error: result.message };
    revalidatePath("/admin/schedule");
    return { message: `${result.value.count} ${result.value.count === 1 ? "parcel" : "parcels"} unassigned.` };
  }

  const runner = runnerIdSchema.safeParse(formText(formData, "runnerUserId"));
  if (!runner.success) return { error: runner.error.issues[0]?.message ?? "Choose a runner." };

  const result = await runAsUser((ctx) => assignRunner(ctx, ids.data, runner.data));
  if (!result.ok) return { error: result.message };
  revalidatePath("/admin/schedule");
  const n = result.value.count;
  return { message: n === 0 ? `Already assigned to ${result.value.runnerName}.` : `${n} ${n === 1 ? "parcel" : "parcels"} assigned to ${result.value.runnerName}.` };
}

// ---------------------------------------------------------------- runner

export async function startDeliveryAction(_prev: TaskState, formData: FormData): Promise<TaskState> {
  const id = idSchema.safeParse(formText(formData, "assignmentId"));
  if (!id.success) return { error: "Something went wrong. Please try again." };

  const result = await runAsUser((ctx) => startDelivery(ctx, id.data));
  if (!result.ok) return { error: result.message };

  revalidatePath("/runner", "layout");
  redirect(`/runner/tasks/${id.data}`);
}

export async function completeDeliveryAction(_prev: TaskState, formData: FormData): Promise<TaskState> {
  const id = idSchema.safeParse(formText(formData, "assignmentId"));
  if (!id.success) return { error: "Something went wrong. Please try again." };
  const code = otpCodeSchema.safeParse(formText(formData, "code"));
  if (!code.success) return { error: code.error.issues[0]?.message ?? "Enter the 6-digit code." };

  const result = await runAsUser((ctx) => completeDelivery(ctx, id.data, code.data));
  if (!result.ok) return { error: result.message };

  revalidatePath("/runner", "layout");
  redirect("/runner?notice=delivered");
}

export async function failDeliveryAction(_prev: TaskState, formData: FormData): Promise<TaskState> {
  const parsed = failSchema.safeParse({
    assignmentId: formText(formData, "assignmentId"),
    reason: formText(formData, "reason"),
    note: formText(formData, "note"),
  });
  if (!parsed.success) {
    const errors = firstErrors(parsed.error);
    return { error: errors["reason"] ?? errors["note"] ?? "Check the details and try again." };
  }

  const result = await runAsUser((ctx) => failDelivery(ctx, parsed.data.assignmentId, parsed.data.reason, parsed.data.note));
  if (!result.ok) return { error: result.message };

  revalidatePath("/runner", "layout");
  redirect("/runner?notice=failed");
}
