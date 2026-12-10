"use client";

import { useActionState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { FormField, inputClass } from "@/components/ui/form-field";
import { createSocietyAction, type PlatformFormState } from "@/features/platform/actions";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

function randomPassword(length = 12): string {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (n) => ALPHABET[n % ALPHABET.length]).join("");
}

export function CreateSocietyForm() {
  const [state, formAction, pending] = useActionState(createSocietyAction, {} as PlatformFormState);
  const passwordRef = useRef<HTMLInputElement>(null);
  const v = state.values ?? {};
  const fe = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="max-w-2xl space-y-6 rounded-xl border border-line bg-surface p-5 sm:p-6" noValidate>
      {state.error ? (
        <p role="alert" className="rounded-md border border-line border-l-4 border-l-danger bg-surface px-3 py-2 text-sm">
          {state.error}
        </p>
      ) : null}

      <section className="space-y-4">
        <h2 className="text-sm font-semibold">1. The society</h2>
        <FormField id="name" label="Society name" error={fe.name}>
          <input id="name" name="name" type="text" defaultValue={v.name ?? ""} maxLength={80} className={inputClass} />
        </FormField>
        <FormField id="address" label="Address (optional)" error={fe.address}>
          <input id="address" name="address" type="text" defaultValue={v.address ?? ""} maxLength={200} className={inputClass} />
        </FormField>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="createWindows" defaultChecked={state.values ? v.createWindows === "on" : true} className="mt-1 h-4 w-4" />
          <span>
            Create standard delivery windows for the next 14 days
            <span className="block text-xs text-muted">Four windows a day. The society admin can change them later.</span>
          </span>
        </label>
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold">2. The first admin</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="adminName" label="Admin's full name" error={fe.adminName}>
            <input id="adminName" name="adminName" type="text" defaultValue={v.adminName ?? ""} maxLength={80} className={inputClass} />
          </FormField>
          <FormField id="adminEmail" label="Admin's email" error={fe.adminEmail}>
            <input id="adminEmail" name="adminEmail" type="email" autoComplete="off" defaultValue={v.adminEmail ?? ""} className={inputClass} />
          </FormField>
        </div>
        <FormField id="adminPassword" label="Temporary password" hint="At least 8 characters. Share it with the admin securely; they can change it after signing in." error={fe.adminPassword}>
          <div className="flex gap-2">
            <input ref={passwordRef} id="adminPassword" name="adminPassword" type="text" autoComplete="off" className={`${inputClass} font-mono`} />
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                if (passwordRef.current) passwordRef.current.value = randomPassword();
              }}
            >
              Generate
            </Button>
          </div>
        </FormField>
      </section>

      <Button type="submit" loading={pending}>
        Create society
      </Button>
    </form>
  );
}
