"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/form-field";
import { updateWindowAction, type AdminFormState } from "@/features/admin/actions";

type Props = { slotId: string; windowLabel: string; capacity: number; booked: number; isActive: boolean };

export function WindowRowForm({ slotId, windowLabel, capacity, booked, isActive }: Props) {
  const [state, formAction, pending] = useActionState(updateWindowAction, {} as AdminFormState);

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <input type="hidden" name="slotId" value={slotId} />
      <div className="min-w-40 flex-1">
        <p className="text-sm font-semibold">{windowLabel}</p>
        <p className="text-xs text-muted">
          {booked} booked{!isActive ? " · closed" : ""}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor={`cap-${slotId}`} className="text-sm">
          Capacity
        </label>
        <input id={`cap-${slotId}`} name="capacity" type="text" inputMode="numeric" defaultValue={capacity} className={`${inputClass} w-20`} />
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={isActive} className="h-4 w-4" />
        Open for booking
      </label>
      <Button type="submit" variant="secondary" loading={pending}>
        Save
      </Button>
      <div className="w-full">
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
      </div>
    </form>
  );
}
