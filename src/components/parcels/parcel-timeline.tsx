import { eventLabel, formatDateTime } from "@/lib/format";

type Event = { id: string; eventType: string; createdAt: Date; note: string | null; actorName: string | null };

export function ParcelTimeline({ events }: { events: Event[] }) {
  if (events.length === 0) return <p className="text-sm text-muted">No activity recorded yet.</p>;
  return (
    <ol className="ml-2 border-l border-line">
      {events.map((e, i) => {
        const last = i === events.length - 1;
        return (
          <li key={e.id} className="relative pb-6 pl-6 last:pb-0">
            <span
              aria-hidden="true"
              className={`absolute -left-[6px] top-1.5 h-3 w-3 rounded-full border-2 ${last ? "border-forest bg-forest" : "border-muted bg-canvas"}`}
            />
            <p className={`text-sm ${last ? "font-semibold" : "font-medium"}`}>{eventLabel(e.eventType)}</p>
            <p className="mt-0.5 font-mono text-xs text-muted">
              {formatDateTime(e.createdAt)}
              {e.actorName ? <span className="font-sans"> · {e.actorName}</span> : null}
            </p>
            {e.note ? <p className="mt-1 text-sm text-muted">{e.note}</p> : null}
          </li>
        );
      })}
    </ol>
  );
}
