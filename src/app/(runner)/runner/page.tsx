import { RunnerTaskList } from "@/components/delivery/runner-task-list";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requirePageContext } from "@/lib/auth/context";
import { listRunnerTasks } from "@/server/services/delivery";

const NOTICES: Record<string, string> = {
  delivered: "Delivery completed. Nice work.",
  failed: "Delivery marked as failed. The resident has been asked to choose a new time.",
};

export default async function RunnerRoutePage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const ctx = await requirePageContext(["RUNNER"]);
  const { notice } = await searchParams;
  const tasks = await listRunnerTasks(ctx, "open");
  const noticeText = notice ? NOTICES[notice] : undefined;

  return (
    <>
      <PageHeader title="My route" description="Deliveries assigned to you, grouped by time window." />
      {noticeText ? (
        <p role="status" className="mb-6 rounded-md border border-line border-l-4 border-l-forest bg-surface px-3 py-2 text-sm">
          {noticeText}
        </p>
      ) : null}
      {tasks.length === 0 ? (
        <EmptyState title="No deliveries assigned">When the society admin assigns parcels to you, they appear here.</EmptyState>
      ) : (
        <RunnerTaskList tasks={tasks} />
      )}
    </>
  );
}
