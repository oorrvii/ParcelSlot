import { ParcelListView, type ParcelListSearchParams } from "@/components/parcels/parcel-list-view";
import { requirePageContext } from "@/lib/auth/context";

export default async function AdminParcelsPage({ searchParams }: { searchParams: Promise<ParcelListSearchParams> }) {
  const ctx = await requirePageContext(["SOCIETY_ADMIN"]);
  return (
    <ParcelListView
      ctx={ctx}
      basePath="/admin/parcels"
      title="Parcels"
      description="All parcels in your society, newest first."
      searchParams={await searchParams}
      showResident={true}
    />
  );
}
