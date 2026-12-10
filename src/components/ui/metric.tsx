import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/lib/navigation";

/** One bordered strip with hairline dividers instead of a grid of separate cards. */
export function MetricStrip({ children, className = "grid-cols-2 sm:grid-cols-4" }: { children: ReactNode; className?: string }) {
  return (
    <dl className={`grid gap-px overflow-hidden rounded-xl border border-line bg-line shadow-[0_18px_40px_-28px_rgba(15,23,42,0.35)] ${className}`}>
      {children}
    </dl>
  );
}

type TileProps = { label: string; value: number | string; hint?: string; icon?: IconName; className?: string };

export function MetricTile({ label, value, hint, icon, className = "" }: TileProps) {
  return (
    <div className={`bg-surface px-4 py-4 ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <dt className="text-xs text-muted">{label}</dt>
        {icon ? (
          <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-forest" style={{ background: "var(--tint-forest)" }}>
            <Icon name={icon} size={15} />
          </span>
        ) : null}
      </div>
      <dd className="mt-2 font-serif text-3xl tabular-nums tracking-tight">{value}</dd>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
