import Link from "next/link";
import { ActivityFeed } from "@/components/parcels/activity-feed";
import { ParcelTable } from "@/components/parcels/parcel-table";
import { EmptyState } from "@/components/ui/empty-state";
import { MetricStrip, MetricTile } from "@/components/ui/metric";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { getResidentOverview } from "@/features/parcels/queries";
import { requirePageContext } from "@/lib/auth/context";
import { formatParcelCode, formatSlotDate, formatWindow, greeting } from "@/lib/format";

export default async function ResidentOverviewPage() {
  const ctx = await requirePageContext(["RESIDENT"]);
  const o = await getResidentOverview(ctx);
  const firstName = ctx.userName.split(" ")[0] ?? ctx.userName;
  const context = [o.flatLabel ? `Flat ${o.flatLabel}` : null, ctx.societyName].filter(Boolean).join(" · ");

  return (
    <>
      <PageHeader title={`${greeting()}, ${firstName}`} description={context} />

      {o.next ? (
        <section
          aria-labelledby="next-delivery"
          className="relative mb-6 overflow-hidden rounded-2xl px-6 py-6 text-white shadow-[0_24px_60px_-30px_rgba(19,28,69,0.7)]"
          style={{ background: "linear-gradient(135deg, var(--forest) 0%, var(--forest-dark) 100%)" }}
        >
          <div aria-hidden="true" className="absolute -right-12 -top-16 h-52 w-52 rounded-full opacity-40 blur-3xl" style={{ background: "var(--clay)" }} />
          <h2 id="next-delivery" className="relative text-xs font-medium uppercase tracking-wide text-white/70">Next delivery</h2>
          <div className="relative mt-3 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-serif text-3xl tracking-tight sm:text-4xl">
                {formatSlotDate(o.next.date)}, {formatWindow(o.next.startTime, o.next.endTime)}
              </p>
              <p className="mt-1.5 text-sm text-white/75">
                {o.next.carrierName} · <span className="font-mono text-xs">{formatParcelCode(o.next.id)}</span>
              </p>
            </div>
            <StatusBadge status={o.next.status} />
          </div>
          <p className="relative mt-4 text-xs text-white/65">This is a delivery window, not an exact-minute appointment.</p>
        </section>
      ) : null}

      <MetricStrip>
        <MetricTile icon="box" label="Awaiting schedule" value={o.metrics.awaiting} />
        <MetricTile icon="calendar" label="Scheduled" value={o.metrics.scheduled} />
        <MetricTile icon="route" label="Out for delivery" value={o.metrics.outForDelivery} />
        <MetricTile icon="check" label="Delivered this month" value={o.metrics.deliveredThisMonth} />
      </MetricStrip>

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <SectionHeader
            title="Your parcels"
            action={
              <Link href="/resident/parcels" className="text-sm text-forest underline">
                View all
              </Link>
            }
          />
          {o.recent.length === 0 ? (
            <EmptyState title="No parcels yet">Parcels appear here as soon as they are received at the society desk.</EmptyState>
          ) : (
            <ParcelTable rows={o.recent} showResident={false} detailBase="/resident/parcels" />
          )}
        </section>
        <section>
          <SectionHeader title="Recent updates" />
          {o.activity.length === 0 ? <EmptyState title="No updates yet" /> : <ActivityFeed items={o.activity} hrefBase="/resident/parcels" />}
        </section>
      </div>
    </>
  );
}
