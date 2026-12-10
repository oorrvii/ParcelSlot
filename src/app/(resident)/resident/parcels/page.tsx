import { ParcelListView, type ParcelListSearchParams } from "@/components/parcels/parcel-list-view";
import { requirePageContext } from "@/lib/auth/context";

export default async function ResidentParcelsPage({ searchParams }: { searchParams: Promise<ParcelListSearchParams> }) {
  const ctx = await requirePageContext(["RESIDENT"]);
  return (
    <ParcelListView
      ctx={ctx}
      basePath="/resident/parcels"
      title="My parcels"
      description="Everything addressed to your flat."
      searchParams={await searchParams}
      showResident={false}
    />
  );
}
