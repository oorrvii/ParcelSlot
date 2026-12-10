import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { inputClass } from "@/components/ui/form-field";
import { PageHeader } from "@/components/ui/page-header";
import { requirePageContext } from "@/lib/auth/context";
import { AUDIT_LABELS, auditLabel } from "@/lib/audit-labels";
import { formatDateTime, formatParcelCode } from "@/lib/format";
import { listAuditLog } from "@/server/services/settings";

export default async function AuditLogPage({ searchParams }: { searchParams: Promise<{ action?: string; page?: string }> }) {
  const ctx = await requirePageContext(["SOCIETY_ADMIN"]);
  const sp = await searchParams;
  const action = sp.action && sp.action in AUDIT_LABELS ? sp.action : undefined;
  const page = /^\d+$/.test(sp.page ?? "") ? Number(sp.page) : 1;
  const data = await listAuditLog(ctx, { action, page });

  const href = (p: number) => `/admin/settings/audit?${new URLSearchParams({ ...(action ? { action } : {}), page: String(p) }).toString()}`;

  return (
    <>
      <Link href="/admin/settings" className="text-sm text-forest underline underline-offset-2">
        ← Settings
      </Link>
      <div className="mt-3">
        <PageHeader title="Audit log" description="A permanent record of changes made in your society." />
      </div>

      <form method="get" className="mb-4 flex flex-wrap items-end gap-2">
        <div>
          <label htmlFor="action" className="mb-1 block text-sm font-medium">
            Action
          </label>
          <select id="action" name="action" defaultValue={action ?? ""} className={`${inputClass} w-auto`}>
            <option value="">All actions</option>
            {Object.entries(AUDIT_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={buttonStyles("secondary")}>
          Filter
        </button>
      </form>

      {data.rows.length === 0 ? (
        <EmptyState title="No entries">Nothing matches these filters.</EmptyState>
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <table className="hidden w-full text-left text-sm md:table">
            <caption className="sr-only">Audit log</caption>
            <thead className="border-b border-line bg-subtle-bg text-xs text-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">When</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Who</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Action</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Record</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{formatDateTime(r.createdAt)}</td>
                  <td className="px-4 py-3">{r.actorName}</td>
                  <td className="px-4 py-3">{auditLabel(r.action)}</td>
                  <td className="px-4 py-3">
                    {r.entityType === "Parcel" ? (
                      <Link href={`/admin/parcels/${r.entityId}`} className="font-mono text-xs text-forest underline underline-offset-2">
                        {formatParcelCode(r.entityId)}
                      </Link>
                    ) : (
                      <span className="text-xs text-muted">{r.entityType}</span>
                    )}
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 font-mono text-xs text-muted" title={r.detail}>
                    {r.detail}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-line md:hidden">
            {data.rows.map((r) => (
              <li key={r.id} className="px-4 py-3">
                <p className="text-sm font-medium">{auditLabel(r.action)}</p>
                <p className="text-xs text-muted">
                  {r.actorName} · {formatDateTime(r.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <nav aria-label="Pages" className="mt-4 flex items-center gap-3 text-sm">
        {data.page > 1 ? (
          <Link href={href(data.page - 1)} className={buttonStyles("secondary")}>
            ← Newer
          </Link>
        ) : null}
        <span className="text-muted">Page {data.page}</span>
        {data.hasNext ? (
          <Link href={href(data.page + 1)} className={buttonStyles("secondary")}>
            Older →
          </Link>
        ) : null}
      </nav>
    </>
  );
}
