import { ParcelDetailView } from "@/components/parcels/parcel-detail-view";
import { requirePageContext } from "@/lib/auth/context";

export default async function ReceivingParcelDetailPage({ params }: { params: Promise<{ parcelId: string }> }) {
  const ctx = await requirePageContext(["RECEIVING_STAFF"]);
  const { parcelId } = await params;
  return <ParcelDetailView ctx={ctx} parcelId={parcelId} backHref="/receiving/desk" backLabel="Parcel desk" />;
}
