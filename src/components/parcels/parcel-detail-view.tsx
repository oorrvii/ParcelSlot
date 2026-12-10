import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { EditIntakeForm } from "@/components/parcels/edit-intake-form";
import { HoldForm } from "@/components/parcels/hold-form";
import { ParcelTimeline } from "@/components/parcels/parcel-timeline";
import { DeliveryPanel } from "@/components/scheduling/delivery-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { SectionHeader } from "@/components/ui/page-header";
import type { AuthContext } from "@/lib/auth/types";
import { AppError } from "@/lib/errors";
import { categoryLabel, formatDateTime, formatParcelCode } from "@/lib/format";
import { can } from "@/lib/permissions";
import { getParcelDetail, type ParcelDetail } from "@/server/services/parcels";

export type DetailNotice = "booked" | "rescheduled" | "cancelled";

const NOTICE_TEXT: Record<DetailNotice, string> = {
  booked: "Delivery time confirmed. We will bring your parcel during the window below.",
  rescheduled: "Delivery time changed.",
  cancelled: "Delivery time cancelled. Choose a new time whenever you are ready.",
};

type Props = { ctx: AuthContext; parcelId: string; backHref: string; backLabel: string; notice?: DetailNotice | undefined };

export async function ParcelDetailView({ ctx, parcelId, backHref, backLabel, notice }: Props) {
  if (!z.string().uuid().safeParse(parcelId).success) notFound();

  let parcel: ParcelDetail;
  try {
    parcel = await getParcelDetail(ctx, parcelId);
  } catch (e) {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  }

  const canManage = can(ctx.role, "parcel:update:intake");
  const rows: Array<[string, string | null]> = [
    ["Carrier", parcel.carrierName],
    ["Tracking number", parcel.trackingNumber],
    ["Category", categoryLabel(parcel.category)],
    ["Received", formatDateTime(parcel.receivedAt)],
    ["Flat", parcel.flatLabel],
    ["Resident", parcel.residentName],
    ["Storage spot", parcel.storageLocation],
    ["Received by", parcel.receivedByName],
    ["Note", parcel.description],
  ];

  return (
    <>
      <Link href={backHref} className="text-sm text-forest underline underline-offset-2">
        ← {backLabel}
      </Link>
      {notice ? (
        <p role="status" className="mt-3 rounded-md border border-line border-l-4 border-l-forest bg-surface px-3 py-2 text-sm">
          {NOTICE_TEXT[notice]}
        </p>
      ) : null}

      <div className="mb-6 mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Parcel</p>
          <h1 className="font-mono text-2xl font-semibold tracking-tight">{formatParcelCode(parcel.id)}</h1>
        </div>
        <StatusBadge status={parcel.status} />
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <section>
            <SectionHeader title="Details" />
            <dl className="grid divide-y divide-line rounded-lg border border-line bg-surface text-sm sm:grid-cols-2 sm:divide-y-0">
              {rows
                .filter(([, value]) => value !== null && value !== "")
                .map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 border-line px-4 py-3 sm:border-b sm:odd:border-r">
                    <dt className="text-muted">{label}</dt>
                    <dd className={`min-w-0 text-right ${label === "Tracking number" ? "font-mono text-xs" : ""}`}>{value}</dd>
                  </div>
                ))}
            </dl>
          </section>

          <section>
            <SectionHeader title="Timeline" />
            <div className="rounded-lg border border-line bg-surface p-5">
              <ParcelTimeline events={parcel.events} />
            </div>
          </section>
        </div>

        <aside className="space-y-8">
          <section>
            <SectionHeader title="Delivery" />
            <DeliveryPanel parcel={parcel} canSchedule={can(ctx.role, "parcel:schedule:own")} />
          </section>

          {canManage && parcel.status !== "DELIVERED" ? (
            <section>
              <SectionHeader title="Desk details" />
              <div className="rounded-lg border border-line bg-surface p-4">
                <EditIntakeForm parcelId={parcel.id} storageLocation={parcel.storageLocation} description={parcel.description} />
              </div>
            </section>
          ) : null}

          {canManage && parcel.status === "RECEIVED_AT_DESK" ? (
            <section>
              <SectionHeader title="Place on hold" />
              <div className="rounded-lg border border-line bg-surface p-4">
                <HoldForm parcelId={parcel.id} mode="hold" />
              </div>
            </section>
          ) : null}

          {canManage && parcel.status === "ON_HOLD" ? (
            <section>
              <SectionHeader title="Release hold" />
              <div className="rounded-lg border border-line bg-surface p-4">
                <HoldForm parcelId={parcel.id} mode="release" />
              </div>
            </section>
          ) : null}
        </aside>
      </div>
    </>
  );
}
