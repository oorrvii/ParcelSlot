"use client";

import { useActionState } from "react";
import { OtpEntry } from "@/components/delivery/otp-entry";
import { Button } from "@/components/ui/button";
import { completeDeliveryAction, type TaskState } from "@/features/delivery/actions";

export function CompleteDeliveryForm({ assignmentId, attemptsLeft }: { assignmentId: string; attemptsLeft: number | null }) {
  const [state, formAction, pending] = useActionState(completeDeliveryAction, {} as TaskState);
  const locked = attemptsLeft !== null && attemptsLeft <= 0;

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <OtpEntry error={state.error} />
      <p className="text-xs text-muted">
        Ask the resident for the code shown in their app. Only enter it once they have the parcel.
        {attemptsLeft !== null ? ` Attempts left: ${attemptsLeft}.` : ""}
      </p>
      <Button type="submit" loading={pending} disabled={locked} className="w-full">
        Complete delivery
      </Button>
      {locked ? <p className="text-sm text-danger">Too many wrong codes. Report an issue instead.</p> : null}
    </form>
  );
}
