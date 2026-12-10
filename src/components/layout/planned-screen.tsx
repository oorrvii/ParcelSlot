import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

/** Honest placeholder for screens that are built in a later phase. */
export function PlannedScreen({ title, description, phase }: { title: string; description: string; phase: number }) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <EmptyState title={`Not built yet (Phase ${phase})`}>
        This screen is part of the build plan and arrives in Phase {phase}. Navigation and access control already work.
      </EmptyState>
    </>
  );
}
