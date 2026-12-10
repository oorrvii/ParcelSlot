import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { requirePageContext } from "@/lib/auth/context";
import { formatDateTime } from "@/lib/format";
import { listRunnerTasks } from "@/server/services/delivery";

export default async function RunnerCompletedPage() {
  const ctx = await requirePageContext(["RUNNER"]);
  const tasks = await listRunnerTasks(ctx, "closed");

  return (
    <>
      <PageHeader title="Completed" description="Deliveries you have finished or reported." />
      {tasks.length === 0 ? (
        <EmptyState title="Nothing completed yet">Finished deliveries are listed here.</EmptyState>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          {tasks.map((t) => (
            <li key={t.assignmentId}>
              <Link href={`/runner/tasks/${t.assignmentId}`} className="flex min-h-16 items-center justify-between gap-4 px-4 py-3 hover:bg-subtle-bg">
                <div className="min-w-0">
                  <p className="text-xl font-semibold tracking-tight">{t.flatLabel}</p>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    <span className="font-mono">{t.parcelCode}</span> · {t.carrierName}
                    {t.finishedAt ? ` · ${formatDateTime(t.finishedAt)}` : ""}
                  </p>
                </div>
                <StatusBadge status={t.assignmentStatus === "COMPLETED" ? "DELIVERED" : "FAILED"} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
