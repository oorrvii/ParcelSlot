import Link from "next/link";
import { StatusBadge } from "@/components/ui/status-badge";
import type { ParcelRow } from "@/features/parcels/types";
import { formatDateTime, formatParcelCode, nextStepText } from "@/lib/format";

function Code({ id, detailBase }: { id: string; detailBase?: string }) {
  const code = formatParcelCode(id);
  if (!detailBase) return <span className="font-mono text-xs">{code}</span>;
  return (
    <Link href={`${detailBase}/${id}`} className="font-mono text-xs text-forest underline underline-offset-2">
      {code}
    </Link>
  );
}

export function ParcelTable({ rows, showResident, detailBase }: { rows: ParcelRow[]; showResident: boolean; detailBase?: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-[0_18px_40px_-30px_rgba(15,23,42,0.35)]">
      <table className="hidden w-full text-left text-sm md:table">
        <caption className="sr-only">Parcels</caption>
        <thead className="border-b border-line bg-subtle-bg text-xs text-muted">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">Parcel</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Carrier</th>
            {showResident ? <th scope="col" className="px-4 py-2.5 font-medium">Resident / flat</th> : null}
            <th scope="col" className="px-4 py-2.5 font-medium">Received</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Next step</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="px-4 py-3">
                <Code id={r.id} detailBase={detailBase} />
                {r.trackingNumber ? <span className="block font-mono text-xs text-muted">{r.trackingNumber}</span> : null}
              </td>
              <td className="px-4 py-3">{r.carrierName}</td>
              {showResident ? (
                <td className="px-4 py-3">
                  {r.residentName}
                  <span className="block text-xs text-muted">Flat {r.flatLabel}</span>
                </td>
              ) : null}
              <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{formatDateTime(r.receivedAt)}</td>
              <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
              <td className="px-4 py-3 text-muted">{nextStepText(r.status)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="divide-y divide-line md:hidden">
        {rows.map((r) => (
          <li key={r.id} className="px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <Code id={r.id} detailBase={detailBase} />
              <StatusBadge status={r.status} />
            </div>
            <p className="mt-2 text-sm">
              {r.carrierName}
              <span className="text-muted"> · {formatDateTime(r.receivedAt)}</span>
            </p>
            {showResident ? <p className="text-sm text-muted">{r.residentName} · Flat {r.flatLabel}</p> : null}
            <p className="mt-1 text-xs text-muted">{nextStepText(r.status)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
