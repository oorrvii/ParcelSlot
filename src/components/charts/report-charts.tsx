import type { ReactNode } from "react";
import { DailyBarChart } from "@/components/charts/daily-bar-chart";
import { UtilizationChart } from "@/components/charts/utilization-chart";
import type { ReportData } from "@/server/services/analytics";

function Panel({ title, note, children, className = "" }: { title: string; note: string; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mb-3 text-xs text-muted">{note}</p>
      <div className="rounded-lg border border-line bg-surface p-4">{children}</div>
    </section>
  );
}

/** The three charts used on both the overview and the reports page. Each answers one question. */
export function ReportCharts({ report }: { report: ReportData }) {
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <Panel title="How many parcels arrived each day?" note={`Registered at the desk, last ${report.days} days`}>
        <DailyBarChart
          title="Parcels received per day"
          categories={report.categories}
          series={[{ key: "received", label: "Received", color: "var(--clay)", values: report.received }]}
        />
      </Panel>
      <Panel title="How did delivery attempts end?" note={`Delivered and failed attempts per day, last ${report.days} days`}>
        <DailyBarChart
          title="Delivery outcomes per day"
          categories={report.categories}
          stacked
          series={[
            { key: "delivered", label: "Delivered", color: "var(--forest)", values: report.delivered },
            { key: "failed", label: "Failed attempts", color: "var(--danger)", values: report.failed },
          ]}
        />
      </Panel>
      <Panel
        className="lg:col-span-2"
        title="Which delivery windows fill up?"
        note={`Booked places as a share of capacity, by time window, last ${report.days} days`}
      >
        <UtilizationChart rows={report.utilization} />
      </Panel>
    </div>
  );
}
