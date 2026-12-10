"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useState } from "react";
import { CapacityMeter } from "@/components/scheduling/capacity-meter";
import { Button, buttonStyles } from "@/components/ui/button";
import { scheduleSlotAction, type ScheduleState } from "@/features/scheduling/actions";
import type { SlotOption } from "@/server/services/scheduling";

type Day = { key: string; label: string; slots: SlotOption[] };

export function SlotPicker({ parcelId, slots, isReschedule }: { parcelId: string; slots: SlotOption[]; isReschedule: boolean }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(scheduleSlotAction, {} as ScheduleState);

  const days = useMemo<Day[]>(() => {
    const map = new Map<string, Day>();
    for (const s of slots) {
      const day = map.get(s.dateKey) ?? { key: s.dateKey, label: s.dateLabel, slots: [] };
      day.slots.push(s);
      map.set(s.dateKey, day);
    }
    return [...map.values()];
  }, [slots]);

  const firstOpen = days.find((d) => d.slots.some((s) => s.state === "available"))?.key ?? days[0]?.key ?? "";
  const [activeKey, setActiveKey] = useState(firstOpen);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // If booking failed (for example the window just filled up), clear the choice and reload availability.
  useEffect(() => {
    if (state.error) {
      setSelectedId(null);
      router.refresh();
    }
  }, [state, router]);

  const activeDay = days.find((d) => d.key === activeKey) ?? days[0];
  const selected = slots.find((s) => s.id === selectedId) ?? null;

  const stateText = (s: SlotOption) =>
    s.isCurrent ? "Your current time" : s.state === "closed" ? "Closed" : s.state === "full" ? "Full" : `${s.remaining} of ${s.capacity} left`;

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="parcelId" value={parcelId} />
      <input type="hidden" name="slotId" value={selectedId ?? ""} />

      <div role="group" aria-label="Delivery dates" className="-mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {days.map((d) => {
          const open = d.slots.filter((s) => s.state === "available").length;
          const active = d.key === activeDay?.key;
          return (
            <button
              key={d.key}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveKey(d.key)}
              className={`min-h-11 shrink-0 rounded-md border px-3 py-1.5 text-left text-sm ${
                active ? "border-forest bg-tint-forest text-forest-dark" : "border-line bg-surface hover:bg-subtle-bg"
              }`}
            >
              <span className="block font-medium">{d.label}</span>
              <span className="block text-xs text-muted">{open > 0 ? `${open} open` : "None open"}</span>
            </button>
          );
        })}
      </div>

      {activeDay ? (
        <ul className="grid gap-3 sm:grid-cols-2" aria-label={`Delivery windows on ${activeDay.label}`}>
          {activeDay.slots.map((s) => {
            const disabled = s.state !== "available" || s.isCurrent;
            const isSelected = s.id === selectedId;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedId(s.id)}
                  className={`w-full rounded-lg border p-4 text-left transition-colors duration-150 ${
                    isSelected ? "border-forest bg-tint-forest" : "border-line bg-surface"
                  } ${disabled ? "cursor-not-allowed opacity-60" : "hover:bg-subtle-bg"}`}
                >
                  <span className="block text-sm font-semibold">{s.windowLabel}</span>
                  <span className="mt-1 block text-xs text-muted">{stateText(s)}</span>
                  <span className="mt-3 block">
                    <CapacityMeter booked={s.capacity - s.remaining} capacity={s.capacity} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="rounded-lg border border-line bg-surface p-4">
        {selected ? (
          <p className="text-sm">
            <span className="font-semibold">
              {selected.dateLabel}, {selected.windowLabel}
            </span>
          </p>
        ) : (
          <p className="text-sm text-muted">Choose a delivery window above.</p>
        )}
        <p className="mt-1 text-xs text-muted">
          You are choosing a delivery window, not an exact-minute appointment. Your parcel will arrive at some point within it.
        </p>
        {state.error ? (
          <p role="alert" className="mt-3 text-sm text-danger">
            {state.error}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button type="submit" loading={pending} disabled={!selected}>
            {isReschedule ? "Confirm new time" : "Confirm delivery time"}
          </Button>
          <Link href={`/resident/parcels/${parcelId}`} className={buttonStyles("ghost")}>
            Back to parcel
          </Link>
        </div>
      </div>
    </form>
  );
}
