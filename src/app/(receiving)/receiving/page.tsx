import Link from "next/link";
import { IntakeForm } from "@/components/parcels/intake-form";
import { ParcelTable } from "@/components/parcels/parcel-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { listParcelRows } from "@/features/parcels/queries";
import { requirePageContext } from "@/lib/auth/context";

export default async function ReceivingIntakePage() {
  const ctx = await requirePageContext(["RECEIVING_STAFF"]);
  const recent = await listParcelRows(ctx, { take: 5 });

  return (
    <>
      <PageHeader title="Parcel intake" description="Find the resident, then register the parcel." />
      <div className="max-w-3xl">
        <IntakeForm />
      </div>

      <section className="mt-10">
        <SectionHeader
          title="Recently registered"
          action={
            <Link href="/receiving/desk" className="text-sm text-forest underline">
              Open parcel desk
            </Link>
          }
        />
        {recent.length === 0 ? (
          <EmptyState title="No parcels yet">Registered parcels appear here.</EmptyState>
        ) : (
          <ParcelTable rows={recent} showResident detailBase="/receiving/desk" />
        )}
      </section>
    </>
  );
}
