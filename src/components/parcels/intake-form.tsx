"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ResidentCombobox } from "@/components/parcels/resident-combobox";
import { Button, buttonStyles } from "@/components/ui/button";
import { FormField, inputClass } from "@/components/ui/form-field";
import { createParcelAction, type CreateParcelState } from "@/features/parcels/actions";
import { CATEGORY_VALUES } from "@/lib/format";

const CATEGORY_TEXT: Record<(typeof CATEGORY_VALUES)[number], string> = {
  DOCUMENT: "Document",
  SMALL_PACKAGE: "Small package",
  MEDIUM_PACKAGE: "Medium package",
  LARGE_PACKAGE: "Large package",
  FRAGILE: "Fragile",
  GROCERY: "Grocery",
  OTHER: "Other",
};

const initial: CreateParcelState = {};

export function IntakeForm() {
  // Changing the key remounts the form with a clean slate ("Register another parcel").
  const [formKey, setFormKey] = useState(0);
  return <IntakeFormInner key={formKey} onReset={() => setFormKey((k) => k + 1)} />;
}

function IntakeFormInner({ onReset }: { onReset: () => void }) {
  const [state, formAction, pending] = useActionState(createParcelAction, initial);

  if (state.created) {
    return (
      <div role="status" className="rounded-lg border border-line border-l-4 border-l-forest bg-surface p-6">
        <h2 className="text-lg font-semibold">Parcel registered</h2>
        <p className="mt-1 text-sm text-muted">
          {state.created.residentName} (Flat {state.created.flatLabel}) has been notified that a parcel is waiting at the desk.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={onReset} className={buttonStyles("primary")} autoFocus>
            Register another parcel
          </button>
          <Link href={`/receiving/desk/${state.created.id}`} className={buttonStyles("secondary")}>
            View parcel
          </Link>
        </div>
      </div>
    );
  }

  const v = state.values ?? {};
  const fe = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-6 rounded-lg border border-line bg-surface p-5 sm:p-6" noValidate>
      {state.error ? (
        <p role="alert" className="rounded-md border border-line border-l-4 border-l-danger bg-surface px-3 py-2 text-sm">
          {state.error}
        </p>
      ) : null}

      {Object.keys(fe).length > 0 ? (
        <p role="alert" className="rounded-md border border-line border-l-4 border-l-danger bg-surface px-3 py-2 text-sm">
          Please fix the highlighted fields below. Remember to pick the resident from the list.
        </p>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">1. Who is it for?</h2>
        <ResidentCombobox defaultId={v.residentMembershipId} defaultLabel={v.residentLabel} error={fe.residentMembershipId} />
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold">2. Parcel details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="carrierName" label="Carrier" error={fe.carrierName}>
            <input id="carrierName" name="carrierName" type="text" defaultValue={v.carrierName ?? ""} maxLength={60} className={inputClass} />
          </FormField>
          <FormField id="trackingNumber" label="Tracking number (optional)" error={fe.trackingNumber}>
            <input id="trackingNumber" name="trackingNumber" type="text" defaultValue={v.trackingNumber ?? ""} maxLength={60} className={`${inputClass} font-mono`} />
          </FormField>
          <FormField id="category" label="Category" error={fe.category}>
            <select id="category" name="category" defaultValue={v.category || "SMALL_PACKAGE"} className={inputClass}>
              {CATEGORY_VALUES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_TEXT[c]}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="storageLocation" label="Shelf or storage spot (optional)" error={fe.storageLocation}>
            <input id="storageLocation" name="storageLocation" type="text" defaultValue={v.storageLocation ?? ""} maxLength={60} placeholder="e.g. Shelf B2" className={inputClass} />
          </FormField>
        </div>
        <FormField id="description" label="Note (optional)" hint="Visible to the resident, e.g. “Fragile, handle with care”." error={fe.description}>
          <textarea id="description" name="description" rows={2} defaultValue={v.description ?? ""} maxLength={200} className={`${inputClass} py-2`} />
        </FormField>
      </section>

      <div className="flex items-center gap-3">
        <Button type="submit" loading={pending}>
          Register parcel
        </Button>
        <p className="text-xs text-muted">The resident is notified right away.</p>
      </div>
    </form>
  );
}
