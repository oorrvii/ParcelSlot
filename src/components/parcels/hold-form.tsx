"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormField, inputClass } from "@/components/ui/form-field";
import { holdParcelAction, releaseParcelAction, type SimpleState } from "@/features/parcels/actions";

export function HoldForm({ parcelId, mode }: { parcelId: string; mode: "hold" | "release" }) {
  const [state, formAction, pending] = useActionState(mode === "hold" ? holdParcelAction : releaseParcelAction, {} as SimpleState);

  return (
    <form action={formAction} className="space-y-3" noValidate>
      <input type="hidden" name="parcelId" value={parcelId} />
      <p className="text-sm text-muted">
        {mode === "hold"
          ? "Use this when a parcel cannot be scheduled yet, for example if it is damaged or the address needs checking. The resident is notified."
          : "Lift the hold so the parcel can be scheduled again. The resident is notified."}
      </p>
      <FormField id={`note-${mode}`} label="Note (optional)">
        <input id={`note-${mode}`} name="note" type="text" maxLength={200} className={inputClass} />
      </FormField>
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" variant={mode === "hold" ? "secondary" : "primary"} loading={pending}>
        {mode === "hold" ? "Place on hold" : "Release to desk"}
      </Button>
    </form>
  );
}
