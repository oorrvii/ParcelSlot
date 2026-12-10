import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { SlotPicker } from "@/components/scheduling/slot-picker";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requirePageContext } from "@/lib/auth/context";
import { AppError } from "@/lib/errors";
import { formatParcelCode } from "@/lib/format";
import { getParcelDetail, type ParcelDetail } from "@/server/services/parcels";
import { getSlotAvailability } from "@/server/services/scheduling";

export default async function ScheduleParcelPage({ params }: { params: Promise<{ parcelId: string }> }) {
  const ctx = await requirePageContext(["RESIDENT"]);
  const { parcelId } = await params;
  if (!z.string().uuid().safeParse(parcelId).success) notFound();

  let parcel: ParcelDetail;
  try {
    parcel = await getParcelDetail(ctx, parcelId);
  } catch (e) {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  }

  const canBook = parcel.status === "RECEIVED_AT_DESK" || parcel.status === "FAILED" || parcel.status === "SCHEDULED";
  if (!canBook) redirect(`/resident/parcels/${parcelId}`);

  const isReschedule = parcel.status === "SCHEDULED";
  const slots = await getSlotAvailability(ctx, parcelId);

  return (
    <>
      <Link href={`/resident/parcels/${parcelId}`} className="text-sm text-forest underline underline-offset-2">
        ← Parcel {formatParcelCode(parcelId)}
      </Link>
      <div className="mt-3">
        <PageHeader
          title={isReschedule ? "Change delivery time" : "Choose a delivery time"}
          description={`${parcel.carrierName} parcel · pick a window that suits you. Booking closes shortly before each window starts.`}
        />
      </div>
      {slots.length === 0 ? (
        <EmptyState title="No delivery windows are open right now">
          Your society has not published delivery windows for the coming days. Please check back later or contact the society desk.
        </EmptyState>
      ) : (
        <SlotPicker parcelId={parcelId} slots={slots} isReschedule={isReschedule} />
      )}
    </>
  );
}
