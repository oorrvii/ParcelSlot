"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { FormField, inputClass } from "@/components/ui/form-field";
import { addResidentAction, addTeamMemberAction, type AdminFormState } from "@/features/admin/actions";

export function AddPersonForm({ kind }: { kind: "resident" | "team" }) {
  const [state, formAction, pending] = useActionState(kind === "resident" ? addResidentAction : addTeamMemberAction, {} as AdminFormState);
  const formRef = useRef<HTMLFormElement>(null);
  const v = state.values ?? {};
  const fe = state.fieldErrors ?? {};

  // Clear the form after a successful save.
  useEffect(() => {
    if (state.saved) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4 rounded-lg border border-line bg-surface p-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id={`${kind}-name`} label="Full name" error={fe.name}>
          <input id={`${kind}-name`} name="name" type="text" defaultValue={v.name ?? ""} maxLength={80} className={inputClass} />
        </FormField>
        <FormField id={`${kind}-email`} label="Email" error={fe.email}>
          <input id={`${kind}-email`} name="email" type="email" autoComplete="off" defaultValue={v.email ?? ""} className={inputClass} />
        </FormField>
        <FormField id={`${kind}-phone`} label="Phone (optional)" error={fe.phone}>
          <input id={`${kind}-phone`} name="phone" type="tel" defaultValue={v.phone ?? ""} className={inputClass} />
        </FormField>
        {kind === "resident" ? (
          <>
            <FormField id="building" label="Building" error={fe.building}>
              <input id="building" name="building" type="text" defaultValue={v.building ?? ""} maxLength={20} placeholder="e.g. A" className={inputClass} />
            </FormField>
            <FormField id="flatNumber" label="Flat number" error={fe.flatNumber}>
              <input id="flatNumber" name="flatNumber" type="text" defaultValue={v.flatNumber ?? ""} maxLength={10} placeholder="e.g. 304" className={inputClass} />
            </FormField>
          </>
        ) : (
          <FormField id="role" label="Role" error={fe.role}>
            <select id="role" name="role" defaultValue={v.role ?? ""} className={inputClass}>
              <option value="" disabled>
                Choose a role
              </option>
              <option value="RECEIVING_STAFF">Receiving staff</option>
              <option value="RUNNER">Runner</option>
            </select>
          </FormField>
        )}
        <FormField id={`${kind}-password`} label="Temporary password" hint="At least 8 characters. Share it with them securely." error={fe.password}>
          <input id={`${kind}-password`} name="password" type="password" autoComplete="new-password" className={inputClass} />
        </FormField>
      </div>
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
        {kind === "resident" ? "Add resident" : "Add team member"}
      </Button>
    </form>
  );
}
