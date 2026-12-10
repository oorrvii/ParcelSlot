/** Visual bar only; the capacity is always also written out as text next to it. */
export function CapacityMeter({ booked, capacity }: { booked: number; capacity: number }) {
  const pct = capacity > 0 ? Math.min(100, Math.round((booked / capacity) * 100)) : 0;
  const color = pct >= 100 ? "bg-danger" : pct >= 75 ? "bg-amber" : "bg-forest";
  return (
    <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-subtle-bg">
      <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
