"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { cancelBookingAction, type ScheduleState } from "@/features/scheduling/actions";

export function CancelBookingForm({ parcelId }: { parcelId: string }) {
  const [state, formAction, pending] = useActionState(cancelBookingAction, {} as ScheduleState);
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <div>
        <Button type="button" variant="ghost" className="w-full" onClick={() => setConfirming(true)}>
          Cancel delivery time
        </Button>
        {state.error ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {state.error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-3 rounded-md border border-line bg-subtle-bg p-3">
      <input type="hidden" name="parcelId" value={parcelId} />
      <p className="text-sm">Cancel this delivery time? The parcel goes back to the desk until you choose a new time.</p>
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="danger" loading={pending}>
          Yes, cancel it
        </Button>
        <Button type="button" variant="secondary" onClick={() => setConfirming(false)} disabled={pending}>
          Keep it
        </Button>
      </div>
    </form>
  );
}
