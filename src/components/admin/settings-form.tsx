"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormField, inputClass } from "@/components/ui/form-field";
import { updateSettingsAction, type AdminFormState } from "@/features/admin/actions";

type Props = { name: string; address: string | null; bookingCutoffMinutes: number; defaultSlotCapacity: number };

export function SettingsForm(props: Props) {
  const [state, formAction, pending] = useActionState(updateSettingsAction, {} as AdminFormState);
  const v = state.values ?? {
    name: props.name,
    address: props.address ?? "",
    bookingCutoffMinutes: String(props.bookingCutoffMinutes),
    defaultSlotCapacity: String(props.defaultSlotCapacity),
  };
  const fe = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="max-w-xl space-y-5 rounded-lg border border-line bg-surface p-5" noValidate>
      <FormField id="name" label="Society name" error={fe.name}>
        <input id="name" name="name" type="text" defaultValue={v.name} maxLength={80} className={inputClass} />
      </FormField>
      <FormField id="address" label="Address (optional)" error={fe.address}>
        <input id="address" name="address" type="text" defaultValue={v.address} maxLength={200} className={inputClass} />
      </FormField>
      <FormField
        id="bookingCutoffMinutes"
        label="Booking cutoff (minutes)"
        hint="Residents can book or change a delivery window until this many minutes before it starts. 120 = 2 hours."
        error={fe.bookingCutoffMinutes}
      >
        <input id="bookingCutoffMinutes" name="bookingCutoffMinutes" type="text" inputMode="numeric" defaultValue={v.bookingCutoffMinutes} className={inputClass} />
      </FormField>
      <FormField
        id="defaultSlotCapacity"
        label="Default capacity per window"
        hint="Suggested when you create new delivery windows."
        error={fe.defaultSlotCapacity}
      >
        <input id="defaultSlotCapacity" name="defaultSlotCapacity" type="text" inputMode="numeric" defaultValue={v.defaultSlotCapacity} className={inputClass} />
      </FormField>

      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state.saved ? (
        <p role="status" className="text-sm text-forest">
          {state.saved}
        </p>
      ) : null}
      <Button type="submit" loading={pending}>
        Save settings
      </Button>
    </form>
  );
}
