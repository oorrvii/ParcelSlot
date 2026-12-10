import { ParcelTable } from "@/components/parcels/parcel-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listParcelRows } from "@/features/parcels/queries";
import { requirePageContext } from "@/lib/auth/context";

export default async function ResidentHistoryPage() {
  const ctx = await requirePageContext(["RESIDENT"]);
  const rows = await listParcelRows(ctx, { status: "DELIVERED" });
  return (
    <>
      <PageHeader title="Delivery history" description="Parcels that have been delivered to you." />
      {rows.length === 0 ? (
        <EmptyState title="No delivered parcels yet">Once a parcel is delivered to your door it is listed here.</EmptyState>
      ) : (
        <ParcelTable rows={rows} showResident={false} />
      )}
    </>
  );
}
