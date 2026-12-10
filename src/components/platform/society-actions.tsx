"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/form-field";
import { resetSocietyAdminPasswordAction, setSocietyActiveAction, type PlatformFormState } from "@/features/platform/actions";

export function ToggleSocietyActiveForm({ societyId, name, isActive }: { societyId: string; name: string; isActive: boolean }) {
  const [state, formAction, pending] = useActionState(setSocietyActiveAction, {} as PlatformFormState);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (state.saved) setConfirming(false);
  }, [state]);

  if (!isActive) {
    return (
      <form action={formAction} className="space-y-2">
        <input type="hidden" name="societyId" value={societyId} />
        <input type="hidden" name="active" value="true" />
        <Button type="submit" loading={pending}>
          Reactivate society
        </Button>
        {state.error ? <p role="alert" className="text-sm text-danger">{state.error}</p> : null}
      </form>
    );
  }

  if (!confirming) {
    return (
      <div className="space-y-2">
        <Button type="button" variant="secondary" onClick={() => setConfirming(true)}>
          Deactivate society
        </Button>
        {state.saved ? <p role="status" className="text-sm text-forest">{state.saved}</p> : null}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-3 rounded-lg border border-line bg-subtle-bg p-4">
      <input type="hidden" name="societyId" value={societyId} />
      <input type="hidden" name="active" value="false" />
      <p className="text-sm">
        Deactivate <strong>{name}</strong>? Nobody in this society can sign in until you reactivate it. Their data is kept.
      </p>
      {state.error ? <p role="alert" className="text-sm text-danger">{state.error}</p> : null}
      <div className="flex gap-2">
        <Button type="submit" variant="danger" loading={pending}>
          Yes, deactivate
        </Button>
        <Button type="button" variant="secondary" onClick={() => setConfirming(false)} disabled={pending}>
          Keep active
        </Button>
      </div>
    </form>
  );
}

export function ResetAdminPasswordForm({ membershipId, name }: { membershipId: string; name: string }) {
  const [state, formAction, pending] = useActionState(resetSocietyAdminPasswordAction, {} as PlatformFormState);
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
        {state.saved ? <p role="status" className="mt-1 max-w-xs text-xs text-forest">{state.saved}</p> : null}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-2" noValidate>
      <input type="hidden" name="membershipId" value={membershipId} />
      <label htmlFor={`reset-${membershipId}`} className="block text-xs">
        New temporary password for {name}
      </label>
      <input id={`reset-${membershipId}`} name="password" type="text" autoComplete="off" className={`${inputClass} max-w-xs font-mono`} />
      {state.error ? <p role="alert" className="max-w-xs text-xs text-danger">{state.error}</p> : null}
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
