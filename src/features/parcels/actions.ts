"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import type { AuthContext } from "@/lib/auth/types";
import { AppError } from "@/lib/errors";
import { createParcelSchema, firstErrors, holdSchema, updateIntakeSchema } from "@/lib/validation/parcel";
import { createParcel, placeOnHold, releaseFromHold, updateIntakeDetails } from "@/server/services/parcels";

export type CreateParcelState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
  created?: { id: string; residentName: string; flatLabel: string };
};
export type EditState = { error?: string; fieldErrors?: Record<string, string>; saved?: boolean };
export type SimpleState = { error?: string; done?: boolean };

function text(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
}

type Outcome<T> = { ok: true; value: T } | { ok: false; message: string };

/** Runs a service call as the signed-in user and turns AppErrors into form messages. */
async function run<T>(fn: (ctx: AuthContext) => Promise<T>): Promise<Outcome<T>> {
  try {
    const ctx = await getAuthContext();
    return { ok: true, value: await fn(ctx) };
  } catch (e) {
    if (e instanceof AppError) {
      if (e.code === "UNAUTHENTICATED") redirect("/login");
      return { ok: false, message: e.message };
    }
    throw e;
  }
}

export async function createParcelAction(_prev: CreateParcelState, formData: FormData): Promise<CreateParcelState> {
  const values = {
    residentMembershipId: text(formData, "residentMembershipId"),
    residentLabel: text(formData, "residentLabel"),
    carrierName: text(formData, "carrierName"),
    trackingNumber: text(formData, "trackingNumber"),
    category: text(formData, "category"),
    storageLocation: text(formData, "storageLocation"),
    description: text(formData, "description"),
  };

  const parsed = createParcelSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error), values };

  const result = await run((ctx) => createParcel(ctx, parsed.data));
  if (!result.ok) return { error: result.message, values };

  revalidatePath("/receiving");
  return { created: { id: result.value.parcelId, residentName: result.value.residentName, flatLabel: result.value.flatLabel } };
}

export async function updateIntakeDetailsAction(_prev: EditState, formData: FormData): Promise<EditState> {
  const parsed = updateIntakeSchema.safeParse({
    parcelId: text(formData, "parcelId"),
    storageLocation: text(formData, "storageLocation"),
    description: text(formData, "description"),
  });
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error) };

  const result = await run((ctx) =>
    updateIntakeDetails(ctx, parsed.data.parcelId, {
      storageLocation: parsed.data.storageLocation,
      description: parsed.data.description,
    }),
  );
  if (!result.ok) return { error: result.message };

  revalidatePath("/", "layout");
  return { saved: true };
}

export async function holdParcelAction(_prev: SimpleState, formData: FormData): Promise<SimpleState> {
  const parsed = holdSchema.safeParse({ parcelId: text(formData, "parcelId"), note: text(formData, "note") });
  if (!parsed.success) return { error: firstErrors(parsed.error)["note"] ?? "Check the details and try again." };

  const result = await run((ctx) => placeOnHold(ctx, parsed.data.parcelId, parsed.data.note));
  if (!result.ok) return { error: result.message };

  revalidatePath("/", "layout");
  return { done: true };
}

export async function releaseParcelAction(_prev: SimpleState, formData: FormData): Promise<SimpleState> {
  const parsed = holdSchema.safeParse({ parcelId: text(formData, "parcelId"), note: text(formData, "note") });
  if (!parsed.success) return { error: firstErrors(parsed.error)["note"] ?? "Check the details and try again." };

  const result = await run((ctx) => releaseFromHold(ctx, parsed.data.parcelId, parsed.data.note));
  if (!result.ok) return { error: result.message };

  revalidatePath("/", "layout");
  return { done: true };
}
