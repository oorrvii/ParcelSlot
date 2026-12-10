type Row = { windowLabel: string; capacity: number; booked: number; pct: number };

/** Horizontal bars; the percentage and counts are always written out, the bar is decoration. */
export function UtilizationChart({ rows }: { rows: Row[] }) {
  if (rows.length === 0) return <p className="text-sm text-muted">No delivery windows in this period.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.windowLabel}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-mono text-xs">{r.windowLabel}</span>
            <span>
              <span className="font-semibold">{r.pct}%</span>
              <span className="text-xs text-muted"> · {r.booked} of {r.capacity} places</span>
            </span>
          </div>
          <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-subtle-bg">
            <div className={`h-full ${r.pct >= 90 ? "bg-danger" : r.pct >= 70 ? "bg-amber" : "bg-forest"}`} style={{ width: `${Math.min(r.pct, 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
