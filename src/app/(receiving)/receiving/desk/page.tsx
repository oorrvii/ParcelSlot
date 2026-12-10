import { ParcelListView, type ParcelListSearchParams } from "@/components/parcels/parcel-list-view";
import { requirePageContext } from "@/lib/auth/context";

export default async function ReceivingDeskPage({ searchParams }: { searchParams: Promise<ParcelListSearchParams> }) {
  const ctx = await requirePageContext(["RECEIVING_STAFF"]);
  return (
    <ParcelListView
      ctx={ctx}
      basePath="/receiving/desk"
      title="Parcel desk"
      description="All parcels in your society, newest first."
      searchParams={await searchParams}
      showResident={true}
    />
  );
}
