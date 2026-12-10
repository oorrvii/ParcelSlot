"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/form-field";
import { failDeliveryAction, type TaskState } from "@/features/delivery/actions";
import { FAIL_REASONS, FAIL_REASON_LABELS } from "@/lib/delivery-reasons";

export function FailDeliveryForm({ assignmentId }: { assignmentId: string }) {
  const [state, formAction, pending] = useActionState(failDeliveryAction, {} as TaskState);
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Button type="button" variant="secondary" className="w-full" onClick={() => setOpen(true)}>
        Report an issue
      </Button>
    );
  }

  return (
    <form action={formAction} className="space-y-3 rounded-md border border-line bg-subtle-bg p-3" noValidate>
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <p className="text-sm">The delivery will be marked as failed and the resident will be asked to choose a new time.</p>
      <div>
        <label htmlFor="reason" className="mb-1 block text-sm font-medium">
          What happened?
        </label>
        <select id="reason" name="reason" defaultValue="" className={inputClass}>
          <option value="" disabled>
            Choose a reason
          </option>
          {FAIL_REASONS.map((r) => (
            <option key={r} value={r}>
              {FAIL_REASON_LABELS[r]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="note" className="mb-1 block text-sm font-medium">
          Note (optional)
        </label>
        <input id="note" name="note" type="text" maxLength={200} className={inputClass} />
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="danger" loading={pending}>
          Mark as failed
        </Button>
        <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
