"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/form-field";
import { StatusBadge } from "@/components/ui/status-badge";
import { boardAction, type BoardState } from "@/features/delivery/actions";
import { formatParcelCode } from "@/lib/format";
import type { BoardRow, BoardRunner } from "@/server/services/operations";

type Props = { rows: BoardRow[]; runners: BoardRunner[] };

export function ScheduleBoard({ rows, runners }: Props) {
  const [state, formAction, pending] = useActionState(boardAction, {} as BoardState);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const selectable = rows.filter((r) => r.selectable);
  const allSelected = selectable.length > 0 && selectable.every((r) => selected.has(r.parcelId));

  // After a successful change, clear the selection (the page data refreshes by itself).
  useEffect(() => {
    if (state.message) setSelected(new Set());
  }, [state]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(selectable.map((r) => r.parcelId)));

  if (rows.length === 0) return null;

  return (
    <form action={formAction} className="space-y-4">
      {[...selected].map((id) => (
        <input key={id} type="hidden" name="parcelId" value={id} />
      ))}

      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-4">
        <div className="min-w-48 flex-1">
          <label htmlFor="runnerUserId" className="mb-1 block text-sm font-medium">
            Runner
          </label>
          <select id="runnerUserId" name="runnerUserId" defaultValue="" className={inputClass}>
            <option value="" disabled>
              Choose a runner
            </option>
            {runners.map((r) => (
              <option key={r.userId} value={r.userId}>
                {r.name} ({r.openCount} open)
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" name="intent" value="assign" loading={pending} disabled={selected.size === 0}>
          Assign {selected.size > 0 ? `${selected.size} selected` : "selected"}
        </Button>
        <Button type="submit" name="intent" value="unassign" variant="secondary" disabled={pending || selected.size === 0}>
          Remove runner
        </Button>
      </div>

      {state.error ? (
        <p role="alert" className="rounded-md border border-line border-l-4 border-l-danger bg-surface px-3 py-2 text-sm">
          {state.error}
        </p>
      ) : null}
      {state.message ? (
        <p role="status" className="rounded-md border border-line border-l-4 border-l-forest bg-surface px-3 py-2 text-sm">
          {state.message}
        </p>
      ) : null}

      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        <table className="hidden w-full text-left text-sm md:table">
          <caption className="sr-only">Parcels scheduled for this day</caption>
          <thead className="border-b border-line bg-subtle-bg text-xs text-muted">
            <tr>
              <th scope="col" className="w-12 px-4 py-2.5">
                <input type="checkbox" aria-label="Select all assignable parcels" checked={allSelected} onChange={toggleAll} disabled={selectable.length === 0} className="h-4 w-4" />
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">Parcel</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Resident / flat</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Window</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Runner</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.parcelId} className={selected.has(r.parcelId) ? "bg-tint-forest" : undefined}>
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label={`Select parcel ${formatParcelCode(r.parcelId)}`}
                    checked={selected.has(r.parcelId)}
                    onChange={() => toggle(r.parcelId)}
                    disabled={!r.selectable}
                    className="h-4 w-4"
                  />
                </td>
                <td className="px-4 py-3">
                  <span className="font-mono text-xs">{formatParcelCode(r.parcelId)}</span>
                  <span className="block text-xs text-muted">{r.carrierName}</span>
                </td>
                <td className="px-4 py-3">
                  {r.residentName}
                  <span className="block text-xs text-muted">Flat {r.flatLabel}</span>
                </td>
                <td className="whitespace-nowrap px-4 py-3">{r.windowLabel}</td>
                <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                <td className="px-4 py-3">{r.runnerName ?? <span className="text-muted">Not assigned</span>}</td>
                <td className="px-4 py-3">
                  <Link href={`/admin/parcels/${r.parcelId}`} className="text-forest underline underline-offset-2">
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <ul className="divide-y divide-line md:hidden">
          {rows.map((r) => (
            <li key={r.parcelId} className={`flex gap-3 px-4 py-3 ${selected.has(r.parcelId) ? "bg-tint-forest" : ""}`}>
              <input
                type="checkbox"
                aria-label={`Select parcel ${formatParcelCode(r.parcelId)}`}
                checked={selected.has(r.parcelId)}
                onChange={() => toggle(r.parcelId)}
                disabled={!r.selectable}
                className="mt-1 h-5 w-5 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/admin/parcels/${r.parcelId}`} className="font-mono text-xs text-forest underline underline-offset-2">
                    {formatParcelCode(r.parcelId)}
                  </Link>
                  <StatusBadge status={r.status} />
                </div>
                <p className="mt-1 text-sm">
                  {r.residentName} · Flat {r.flatLabel}
                </p>
                <p className="text-xs text-muted">
                  {r.windowLabel} · {r.runnerName ?? "Not assigned"}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </form>
  );
}
