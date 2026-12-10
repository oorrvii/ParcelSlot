"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormField, inputClass } from "@/components/ui/form-field";
import { createWindowsAction, type AdminFormState } from "@/features/admin/actions";

type Props = { defaultFrom: string; defaultTo: string; defaultCapacity: number };

export function CreateWindowsForm({ defaultFrom, defaultTo, defaultCapacity }: Props) {
  const [state, formAction, pending] = useActionState(createWindowsAction, {} as AdminFormState);
  const v = state.values ?? { fromDate: defaultFrom, toDate: defaultTo, startTime: "09:00", endTime: "11:00", capacity: String(defaultCapacity) };
  const fe = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-4 rounded-lg border border-line bg-surface p-5" noValidate>
      <p className="text-sm text-muted">Creates the same window on every date in the range. Dates that already have this window are skipped.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <FormField id="fromDate" label="From date" error={fe.fromDate}>
          <input id="fromDate" name="fromDate" type="date" defaultValue={v.fromDate} className={inputClass} />
        </FormField>
        <FormField id="toDate" label="To date" error={fe.toDate}>
          <input id="toDate" name="toDate" type="date" defaultValue={v.toDate} className={inputClass} />
        </FormField>
        <FormField id="startTime" label="Starts" error={fe.startTime}>
          <input id="startTime" name="startTime" type="time" defaultValue={v.startTime} className={inputClass} />
        </FormField>
        <FormField id="endTime" label="Ends" error={fe.endTime}>
          <input id="endTime" name="endTime" type="time" defaultValue={v.endTime} className={inputClass} />
        </FormField>
        <FormField id="capacity" label="Capacity" error={fe.capacity}>
          <input id="capacity" name="capacity" type="text" inputMode="numeric" defaultValue={v.capacity} className={inputClass} />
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
        Create windows
      </Button>
    </form>
  );
}
