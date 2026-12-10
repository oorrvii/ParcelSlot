"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { startDeliveryAction, type TaskState } from "@/features/delivery/actions";

export function StartDeliveryForm({ assignmentId }: { assignmentId: string }) {
  const [state, formAction, pending] = useActionState(startDeliveryAction, {} as TaskState);
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <p className="text-sm text-muted">Starting the delivery tells the resident you are on your way and gives them their delivery code.</p>
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" loading={pending} className="w-full">
        Start delivery
      </Button>
    </form>
  );
}
