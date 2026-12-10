import { ParcelDetailView } from "@/components/parcels/parcel-detail-view";
import { requirePageContext } from "@/lib/auth/context";

export default async function AdminParcelDetailPage({ params }: { params: Promise<{ parcelId: string }> }) {
  const ctx = await requirePageContext(["SOCIETY_ADMIN"]);
  const { parcelId } = await params;
  return <ParcelDetailView ctx={ctx} parcelId={parcelId} backHref="/admin/parcels" backLabel="Parcels" />;
}
