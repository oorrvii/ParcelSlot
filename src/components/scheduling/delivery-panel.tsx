import Link from "next/link";
import { CancelBookingForm } from "@/components/scheduling/cancel-booking-form";
import { buttonStyles } from "@/components/ui/button";
import { formatSlotDate, formatWindow } from "@/lib/format";
import type { ParcelDetail } from "@/server/services/parcels";

export function DeliveryPanel({ parcel, canSchedule }: { parcel: ParcelDetail; canSchedule: boolean }) {
  const slot = parcel.slot;
  const scheduleHref = `/resident/parcels/${parcel.id}/schedule`;
  const showSlot = slot && parcel.status !== "RECEIVED_AT_DESK" && parcel.status !== "FAILED";

  return (
    <div className="rounded-lg border border-line bg-surface p-4 text-sm">
      {showSlot && slot ? (
        <>
          <p className="font-semibold">
            {formatSlotDate(slot.date)}, {formatWindow(slot.startTime, slot.endTime)}
          </p>
          <p className="mt-1 text-xs text-muted">This is a delivery window, not an exact-minute appointment.</p>
        </>
      ) : (
        <p className="text-muted">No delivery time has been chosen yet.</p>
      )}

      {parcel.deliveryCode ? (
        <div className="mt-4 rounded-md border border-line bg-tint-amber p-3">
          <p className="text-xs font-medium text-[#6f5110]">Your delivery code</p>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-[0.3em]" aria-label={`Code ${parcel.deliveryCode.split("").join(" ")}`}>
            {parcel.deliveryCode}
          </p>
          <p className="mt-2 text-xs text-[#6f5110]">Give this code to the runner only when you have your parcel in your hands.</p>
          <p className="mt-1 text-xs text-muted">Demo mode: shown here because no SMS service is connected.</p>
        </div>
      ) : null}

      {canSchedule ? (
        <div className="mt-4 space-y-3">
          {parcel.status === "RECEIVED_AT_DESK" || parcel.status === "FAILED" ? (
            <Link href={scheduleHref} className={buttonStyles("primary", "w-full")}>
              Choose delivery time
            </Link>
          ) : null}
          {parcel.status === "SCHEDULED" ? (
            <>
              <Link href={scheduleHref} className={buttonStyles("secondary", "w-full")}>
                Change time
              </Link>
              <CancelBookingForm parcelId={parcel.id} />
            </>
          ) : null}
          {parcel.status === "ASSIGNED" ? (
            <p className="text-muted">A runner has been assigned. To change the time, please contact the society desk.</p>
          ) : null}
          {parcel.status === "OUT_FOR_DELIVERY" ? <p className="text-muted">Your parcel is on its way.</p> : null}
          {parcel.status === "ON_HOLD" ? <p className="text-muted">This parcel is on hold at the desk. The desk will be in touch.</p> : null}
        </div>
      ) : null}
    </div>
  );
}
