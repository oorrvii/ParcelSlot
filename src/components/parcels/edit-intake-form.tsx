"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormField, inputClass } from "@/components/ui/form-field";
import { updateIntakeDetailsAction, type EditState } from "@/features/parcels/actions";

type Props = { parcelId: string; storageLocation: string | null; description: string | null };

export function EditIntakeForm({ parcelId, storageLocation, description }: Props) {
  const [state, formAction, pending] = useActionState(updateIntakeDetailsAction, {} as EditState);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="parcelId" value={parcelId} />
      <FormField id="edit-storage" label="Shelf or storage spot" error={fe.storageLocation}>
        <input id="edit-storage" name="storageLocation" type="text" defaultValue={storageLocation ?? ""} maxLength={60} className={inputClass} />
      </FormField>
      <FormField id="edit-description" label="Note for the resident" error={fe.description}>
        <textarea id="edit-description" name="description" rows={2} defaultValue={description ?? ""} maxLength={200} className={`${inputClass} py-2`} />
      </FormField>
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state.saved ? (
        <p role="status" className="text-sm text-forest">
          Details saved.
        </p>
      ) : null}
      <Button type="submit" variant="secondary" loading={pending}>
        Save details
      </Button>
    </form>
  );
}
