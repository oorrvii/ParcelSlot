import type { ParcelStatus } from "@prisma/client";

const CONFIG: Record<ParcelStatus, { label: string; cls: string }> = {
  RECEIVED_AT_DESK: { label: "Received at desk", cls: "bg-subtle-bg text-ink" },
  SCHEDULED: { label: "Scheduled", cls: "bg-tint-forest text-forest-dark" },
  ASSIGNED: { label: "Assigned", cls: "bg-tint-blue text-[#0b5560]" },
  OUT_FOR_DELIVERY: { label: "Out for delivery", cls: "bg-tint-amber text-[#6f5110]" },
  DELIVERED: { label: "Delivered", cls: "bg-success-bg text-[#1f5c3a]" },
  FAILED: { label: "Failed attempt", cls: "bg-tint-danger text-[#8f362e]" },
  ON_HOLD: { label: "On hold", cls: "bg-subtle-bg text-muted" },
};

export function statusLabel(status: ParcelStatus): string {
  return CONFIG[status].label;
}

/** Status is always shown as text; the dot is decoration only. */
export function StatusBadge({ status }: { status: ParcelStatus }) {
  const c = CONFIG[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-line px-2 py-0.5 text-xs font-medium ${c.cls}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {c.label}
    </span>
  );
}
