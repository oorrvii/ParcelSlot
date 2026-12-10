import { ParcelTable } from "@/components/parcels/parcel-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { listParcelRows } from "@/features/parcels/queries";
import { requirePageContext } from "@/lib/auth/context";

export default async function ReceivingExceptionsPage() {
  const ctx = await requirePageContext(["RECEIVING_STAFF"]);
  const [onHold, failed] = await Promise.all([
    listParcelRows(ctx, { status: "ON_HOLD" }),
    listParcelRows(ctx, { status: "FAILED" }),
  ]);

  return (
    <>
      <PageHeader title="Exceptions" description="Parcels that need attention at the desk." />

      <section>
        <SectionHeader title={`On hold (${onHold.length})`} />
        {onHold.length === 0 ? (
          <EmptyState title="Nothing on hold">Parcels you place on hold appear here so you can release them later.</EmptyState>
        ) : (
          <ParcelTable rows={onHold} showResident detailBase="/receiving/desk" />
        )}
      </section>

      <section className="mt-10">
        <SectionHeader title={`Failed delivery attempts (${failed.length})`} />
        {failed.length === 0 ? (
          <EmptyState title="No failed attempts">Parcels that could not be delivered appear here until they are rescheduled.</EmptyState>
        ) : (
          <ParcelTable rows={failed} showResident detailBase="/receiving/desk" />
        )}
      </section>
    </>
  );
}
