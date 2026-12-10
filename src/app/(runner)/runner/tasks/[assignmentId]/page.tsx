import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CompleteDeliveryForm } from "@/components/delivery/complete-delivery-form";
import { FailDeliveryForm } from "@/components/delivery/fail-delivery-form";
import { StartDeliveryForm } from "@/components/delivery/start-delivery-form";
import { StatusBadge } from "@/components/ui/status-badge";
import { requirePageContext } from "@/lib/auth/context";
import { AppError } from "@/lib/errors";
import { categoryLabel, formatDateTime } from "@/lib/format";
import { getRunnerTask, type RunnerTaskDetail } from "@/server/services/delivery";

export default async function RunnerTaskPage({ params }: { params: Promise<{ assignmentId: string }> }) {
  const ctx = await requirePageContext(["RUNNER"]);
  const { assignmentId } = await params;
  if (!z.string().uuid().safeParse(assignmentId).success) notFound();

  let task: RunnerTaskDetail;
  try {
    task = await getRunnerTask(ctx, assignmentId);
  } catch (e) {
    if (e instanceof AppError && e.code === "ASSIGNMENT_NOT_FOUND") notFound();
    throw e;
  }

  const rows: Array<[string, string | null]> = [
    ["Window", task.dateLabel && task.windowLabel ? `${task.dateLabel}, ${task.windowLabel}` : null],
    ["Parcel", task.parcelCode],
    ["Carrier", task.carrierName],
    ["Category", categoryLabel(task.category)],
    ["Pick up from", task.storageLocation],
    ["Note", task.note],
    ["Started", task.startedAt ? formatDateTime(task.startedAt) : null],
    ["Finished", task.finishedAt ? formatDateTime(task.finishedAt) : null],
  ];

  return (
    <>
      <Link href={task.assignmentStatus === "COMPLETED" || task.assignmentStatus === "FAILED" ? "/runner/completed" : "/runner"} className="text-sm text-forest underline underline-offset-2">
        ← Back to list
      </Link>

      <div className="mb-6 mt-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Deliver to</p>
          <h1 className="text-4xl font-semibold tracking-tight">{task.flatLabel}</h1>
        </div>
        <StatusBadge status={task.parcelStatus} />
      </div>

      <dl className="mb-6 divide-y divide-line rounded-lg border border-line bg-surface text-sm">
        {rows
          .filter(([, v]) => v)
          .map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-muted">{label}</dt>
              <dd className={`min-w-0 text-right ${label === "Parcel" ? "font-mono text-xs" : ""}`}>{value}</dd>
            </div>
          ))}
      </dl>

      <section aria-label="Actions" className="space-y-4 rounded-lg border border-line bg-surface p-4">
        {task.assignmentStatus === "ASSIGNED" ? <StartDeliveryForm assignmentId={task.assignmentId} /> : null}
        {task.assignmentStatus === "IN_PROGRESS" ? (
          <>
            <CompleteDeliveryForm assignmentId={task.assignmentId} attemptsLeft={task.attemptsLeft} />
            <div className="border-t border-line pt-4">
              <FailDeliveryForm assignmentId={task.assignmentId} />
            </div>
          </>
        ) : null}
        {task.assignmentStatus === "COMPLETED" ? <p className="text-sm">Delivered. This delivery is complete.</p> : null}
        {task.assignmentStatus === "FAILED" ? <p className="text-sm">This attempt was reported as failed. The resident has been asked to reschedule.</p> : null}
        {task.assignmentStatus === "CANCELLED" ? <p className="text-sm">This assignment was cancelled.</p> : null}
      </section>
    </>
  );
}
