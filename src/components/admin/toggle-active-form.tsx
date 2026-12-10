"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { setMemberActiveAction, type AdminFormState } from "@/features/admin/actions";

export function ToggleActiveForm({ membershipId, name, isActive }: { membershipId: string; name: string; isActive: boolean }) {
  const [state, formAction, pending] = useActionState(setMemberActiveAction, {} as AdminFormState);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (state.saved) setConfirming(false);
  }, [state]);

  if (!isActive) {
    return (
      <form action={formAction}>
        <input type="hidden" name="membershipId" value={membershipId} />
        <input type="hidden" name="active" value="true" />
        <Button type="submit" variant="secondary" loading={pending} aria-label={`Reactivate ${name}`}>
          Reactivate
        </Button>
        {state.error ? <p role="alert" className="mt-1 text-xs text-danger">{state.error}</p> : null}
      </form>
    );
  }

  if (!confirming) {
    return (
      <div>
        <Button type="button" variant="ghost" onClick={() => setConfirming(true)} aria-label={`Deactivate ${name}`}>
          Deactivate
        </Button>
        {state.error ? <p role="alert" className="mt-1 max-w-xs text-xs text-danger">{state.error}</p> : null}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="membershipId" value={membershipId} />
      <input type="hidden" name="active" value="false" />
      <p className="max-w-xs text-xs">Deactivate {name}? They will be signed out and cannot sign in again until reactivated.</p>
      <div className="flex gap-2">
        <Button type="submit" variant="danger" loading={pending}>
          Yes, deactivate
        </Button>
        <Button type="button" variant="secondary" onClick={() => setConfirming(false)} disabled={pending}>
          Keep
        </Button>
      </div>
    </form>
  );
}
