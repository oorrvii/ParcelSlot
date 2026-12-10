"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/form-field";
import { resetPasswordAction, type AdminFormState } from "@/features/admin/actions";

export function ResetPasswordForm({ membershipId, name }: { membershipId: string; name: string }) {
  const [state, formAction, pending] = useActionState(resetPasswordAction, {} as AdminFormState);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (state.saved) setOpen(false);
  }, [state]);

  if (!open) {
    return (
      <div>
        <Button type="button" variant="ghost" onClick={() => setOpen(true)} aria-label={`Reset password for ${name}`}>
          Reset password
        </Button>
        {state.saved ? (
          <p role="status" className="mt-1 max-w-xs text-xs text-forest">
            {state.saved}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-2" noValidate>
      <input type="hidden" name="membershipId" value={membershipId} />
      <label htmlFor={`pw-${membershipId}`} className="block text-xs">
        New temporary password for {name}
      </label>
      <input id={`pw-${membershipId}`} name="password" type="password" autoComplete="new-password" className={`${inputClass} max-w-xs`} />
      {state.error ? (
        <p role="alert" className="max-w-xs text-xs text-danger">
          {state.error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" loading={pending}>
          Set password
        </Button>
        <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
