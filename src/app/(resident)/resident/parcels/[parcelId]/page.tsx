import { ParcelDetailView, type DetailNotice } from "@/components/parcels/parcel-detail-view";
import { requirePageContext } from "@/lib/auth/context";

const NOTICES: readonly DetailNotice[] = ["booked", "rescheduled", "cancelled"];

export default async function ResidentParcelDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ parcelId: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const ctx = await requirePageContext(["RESIDENT"]);
  const { parcelId } = await params;
  const { notice } = await searchParams;
  const safeNotice = NOTICES.find((n) => n === notice);
  return <ParcelDetailView ctx={ctx} parcelId={parcelId} backHref="/resident/parcels" backLabel="My parcels" notice={safeNotice} />;
}
