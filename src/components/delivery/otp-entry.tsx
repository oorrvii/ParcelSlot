"use client";

import { inputClass } from "@/components/ui/form-field";

/** Six-digit code field with a numeric keypad on phones. */
export function OtpEntry({ id = "code", error }: { id?: string; error?: string | undefined }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        Delivery code from the resident
      </label>
      <input
        id={id}
        name="code"
        type="text"
        inputMode="numeric"
        pattern="[0-9]{6}"
        maxLength={6}
        autoComplete="one-time-code"
        placeholder="______"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${inputClass} text-center font-mono text-2xl tracking-[0.5em] ${error ? "border-danger" : ""}`}
        onInput={(e) => {
          e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, 6);
        }}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
