import Link from "next/link";
import { ReportCharts } from "@/components/charts/report-charts";
import { ParcelTable } from "@/components/parcels/parcel-table";
import { EmptyState } from "@/components/ui/empty-state";
import { MetricStrip, MetricTile } from "@/components/ui/metric";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { listParcelRows } from "@/features/parcels/queries";
import { requirePageContext } from "@/lib/auth/context";
import { getReport, getTodayMetrics } from "@/server/services/analytics";

const pct = (v: number | null) => (v === null ? "–" : `${v}%`);

export default async function AdminOverviewPage() {
  const ctx = await requirePageContext(["SOCIETY_ADMIN"]);
  const [today, report, awaiting] = await Promise.all([
    getTodayMetrics(ctx),
    getReport(ctx, 7),
    listParcelRows(ctx, { status: "RECEIVED_AT_DESK", take: 8 }),
  ]);

  return (
    <>
      <PageHeader title="Overview" description={`${ctx.societyName} · live figures from your parcel records`} />

      <MetricStrip className="grid-cols-2 sm:grid-cols-4 lg:grid-cols-7">
        <MetricTile icon="box" label="Received today" value={today.receivedToday} />
        <MetricTile icon="clock" label="Awaiting scheduling" value={today.awaitingScheduling} />
        <MetricTile icon="calendar" label="Scheduled for today" value={today.scheduledToday} hint="still to deliver" />
        <MetricTile icon="check" label="Delivered today" value={today.deliveredToday} />
        <MetricTile icon="alert" label="Failed attempts" value={today.failedAwaitingReschedule} hint="awaiting reschedule" />
        <MetricTile icon="chart" label="Slot utilization" value={pct(today.utilizationToday)} hint="today" />
        <MetricTile icon="check" label="Delivery success" value={pct(today.successRate7d)} hint="last 7 days" className="col-span-2 sm:col-span-4 lg:col-span-1" />
      </MetricStrip>

      <div className="mt-8">
        <ReportCharts report={report} />
      </div>

      <section className="mt-10">
        <SectionHeader
          title="Awaiting scheduling"
          action={
            <Link href="/admin/parcels?status=RECEIVED_AT_DESK" className="text-sm text-forest underline">
              View all
            </Link>
          }
        />
        {awaiting.length === 0 ? (
          <EmptyState title="Nothing waiting">Every received parcel has a delivery time.</EmptyState>
        ) : (
          <ParcelTable rows={awaiting} showResident detailBase="/admin/parcels" />
        )}
      </section>
    </>
  );
}
