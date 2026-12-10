import Link from "next/link";
import { eventLabel, formatDateTime, formatParcelCode } from "@/lib/format";

type Item = { id: string; eventType: string; createdAt: Date; parcelId: string };

export function ActivityFeed({ items, hrefBase }: { items: Item[]; hrefBase?: string }) {
  return (
    <ol className="divide-y divide-line rounded-lg border border-line bg-surface">
      {items.map((e) => (
        <li key={e.id} className="px-4 py-3">
          <p className="text-sm">{eventLabel(e.eventType)}</p>
          <p className="mt-0.5 text-xs text-muted">
            {hrefBase ? (
              <Link href={`${hrefBase}/${e.parcelId}`} className="font-mono text-forest underline underline-offset-2">
                {formatParcelCode(e.parcelId)}
              </Link>
            ) : (
              <span className="font-mono">{formatParcelCode(e.parcelId)}</span>
            )} · {formatDateTime(e.createdAt)}
          </p>
        </li>
      ))}
    </ol>
  );
}
