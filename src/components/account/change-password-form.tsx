"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { FormField, inputClass } from "@/components/ui/form-field";
import { changePasswordAction, type PasswordState } from "@/features/account/actions";

export function ChangePasswordForm({ action = changePasswordAction }: { action?: typeof changePasswordAction }) {
  const [state, formAction, pending] = useActionState(action, {} as PasswordState);
  const formRef = useRef<HTMLFormElement>(null);
  const fe = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.saved) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4 rounded-lg border border-line bg-surface p-5" noValidate>
      <FormField id="currentPassword" label="Current password" error={fe.currentPassword}>
        <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" className={inputClass} />
      </FormField>
      <FormField id="newPassword" label="New password" hint="At least 8 characters." error={fe.newPassword}>
        <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" className={inputClass} />
      </FormField>
      <FormField id="confirmPassword" label="Repeat new password" error={fe.confirmPassword}>
        <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" className={inputClass} />
      </FormField>
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state.saved ? (
        <p role="status" className="text-sm text-forest">
          Password changed.
        </p>
      ) : null}
      <Button type="submit" loading={pending}>
        Change password
      </Button>
    </form>
  );
}
