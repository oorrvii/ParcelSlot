"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { formText, runAsUser } from "@/features/shared/run-action";
import { cancelBooking, scheduleSlot } from "@/server/services/scheduling";

export type ScheduleState = { error?: string };

const scheduleSchema = z.object({ parcelId: z.string().uuid(), slotId: z.string().uuid({ message: "Choose a delivery window." }) });
const cancelSchema = z.object({ parcelId: z.string().uuid() });

export async function scheduleSlotAction(_prev: ScheduleState, formData: FormData): Promise<ScheduleState> {
  const parsed = scheduleSchema.safeParse({ parcelId: formText(formData, "parcelId"), slotId: formText(formData, "slotId") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Choose a delivery window." };

  const result = await runAsUser((ctx) => scheduleSlot(ctx, parsed.data.parcelId, parsed.data.slotId));
  if (!result.ok) return { error: result.message };

  revalidatePath("/", "layout");
  redirect(`/resident/parcels/${parsed.data.parcelId}?notice=${result.value.mode}`);
}

export async function cancelBookingAction(_prev: ScheduleState, formData: FormData): Promise<ScheduleState> {
  const parsed = cancelSchema.safeParse({ parcelId: formText(formData, "parcelId") });
  if (!parsed.success) return { error: "Something went wrong. Please try again." };

  const result = await runAsUser((ctx) => cancelBooking(ctx, parsed.data.parcelId));
  if (!result.ok) return { error: result.message };

  revalidatePath("/", "layout");
  redirect(`/resident/parcels/${parsed.data.parcelId}?notice=cancelled`);
}
