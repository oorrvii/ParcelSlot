import Link from "next/link";
import { ParcelStatus } from "@prisma/client";
import { z } from "zod";
import { ParcelTable } from "@/components/parcels/parcel-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search-input";
import { statusLabel } from "@/components/ui/status-badge";
import { listParcelRows } from "@/features/parcels/queries";
import type { AuthContext } from "@/lib/auth/types";

export type ParcelListSearchParams = { status?: string; q?: string };

const STATUSES: ParcelStatus[] = ["RECEIVED_AT_DESK", "SCHEDULED", "ASSIGNED", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED", "ON_HOLD"];

type Props = {
  ctx: AuthContext;
  basePath: string;
  title: string;
  description: string;
  searchParams: ParcelListSearchParams;
  showResident: boolean;
};

export async function ParcelListView({ ctx, basePath, title, description, searchParams, showResident }: Props) {
  const parsed = z.nativeEnum(ParcelStatus).safeParse(searchParams.status);
  const status = parsed.success ? parsed.data : undefined;
  const q = (searchParams.q ?? "").trim().slice(0, 80);

  const rows = await listParcelRows(ctx, { status, q: q || undefined });

  const hrefFor = (s?: ParcelStatus) => {
    const p = new URLSearchParams();
    if (s) p.set("status", s);
    if (q) p.set("q", q);
    const qs = p.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const chip = (active: boolean) =>
    `inline-flex min-h-11 items-center whitespace-nowrap rounded-md border px-3 text-sm ${
      active ? "border-forest bg-tint-forest font-medium text-forest-dark" : "border-line bg-surface hover:bg-subtle-bg"
    }`;

  const filtered = Boolean(status || q);

  return (
    <>
      <PageHeader title={title} description={description} />
      <div className="mb-4 flex flex-col gap-3">
        <SearchInput
          defaultValue={q}
          placeholder={showResident ? "Search carrier, tracking, flat or resident" : "Search carrier or tracking number"}
          hidden={status ? { status } : undefined}
        />
        <nav aria-label="Filter by status" className="-mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <Link href={hrefFor(undefined)} aria-current={!status ? "true" : undefined} className={chip(!status)}>
            All
          </Link>
          {STATUSES.map((s) => (
            <Link key={s} href={hrefFor(s)} aria-current={status === s ? "true" : undefined} className={chip(status === s)}>
              {statusLabel(s)}
            </Link>
          ))}
        </nav>
      </div>

      <p className="mb-2 text-xs text-muted" aria-live="polite">
        {rows.length} {rows.length === 1 ? "parcel" : "parcels"}
      </p>

      {rows.length === 0 ? (
        <EmptyState title={filtered ? "No parcels match these filters" : "No parcels yet"}>
          {filtered ? (
            <>
              Try a different search or{" "}
              <Link href={basePath} className="text-forest underline">
                clear the filters
              </Link>
              .
            </>
          ) : (
            "Parcels appear here as soon as they are received at the society desk."
          )}
        </EmptyState>
      ) : (
        <ParcelTable rows={rows} showResident={showResident} detailBase={basePath} />
      )}
    </>
  );
}
