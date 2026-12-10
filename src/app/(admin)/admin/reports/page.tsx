import Link from "next/link";
import { ReportCharts } from "@/components/charts/report-charts";
import { buttonStyles } from "@/components/ui/button";
import { MetricStrip, MetricTile } from "@/components/ui/metric";
import { PageHeader } from "@/components/ui/page-header";
import { requirePageContext } from "@/lib/auth/context";
import { getReport } from "@/server/services/analytics";

const PERIODS = [7, 14, 30] as const;

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const ctx = await requirePageContext(["SOCIETY_ADMIN"]);
  const { days: raw } = await searchParams;
  const days = PERIODS.find((p) => String(p) === raw) ?? 7;
  const report = await getReport(ctx, days);
  const t = report.totals;

  const chip = (active: boolean) =>
    `inline-flex min-h-11 items-center rounded-md border px-3 text-sm ${
      active ? "border-forest bg-tint-forest font-medium text-forest-dark" : "border-line bg-surface hover:bg-subtle-bg"
    }`;

  return (
    <>
      <PageHeader
        title="Reports"
        description={`${report.fromKey} to ${report.toKey} (India time)`}
        action={
          <div className="flex flex-wrap gap-2">
            <a href={`/api/admin/reports?days=${days}&format=csv`} className={buttonStyles("secondary")}>
              Download daily summary (CSV)
            </a>
            <a href={`/api/admin/reports?days=${days}&format=parcels`} className={buttonStyles("secondary")}>
              Download parcels (CSV)
            </a>
          </div>
        }
      />

      <nav aria-label="Report period" className="mb-6 flex gap-2">
        {PERIODS.map((p) => (
          <Link key={p} href={`/admin/reports?days=${p}`} aria-current={p === days ? "true" : undefined} className={chip(p === days)}>
            Last {p} days
          </Link>
        ))}
      </nav>

      <MetricStrip className="grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        <MetricTile icon="box" label="Parcels received" value={t.received} />
        <MetricTile icon="check" label="Delivered" value={t.delivered} />
        <MetricTile icon="alert" label="Failed attempts" value={t.failed} />
        <MetricTile icon="chart" label="Delivery success" value={t.successRate === null ? "–" : `${t.successRate}%`} hint="delivered ÷ attempts" />
        <MetricTile icon="clock" label="Avg. time to deliver" value={t.avgHoursToDeliver === null ? "–" : `${t.avgHoursToDeliver} h`} hint="from desk to door" />
        <MetricTile icon="calendar" label="Slot utilization" value={report.utilizationOverall === null ? "–" : `${report.utilizationOverall}%`} hint="booked ÷ capacity" />
      </MetricStrip>

      <div className="mt-8">
        <ReportCharts report={report} />
      </div>
    </>
  );
}
