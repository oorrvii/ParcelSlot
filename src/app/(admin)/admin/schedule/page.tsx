import { ScheduleBoard } from "@/components/delivery/schedule-board";
import { CapacityMeter } from "@/components/scheduling/capacity-meter";
import { DateNavigation } from "@/components/ui/date-navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { requirePageContext } from "@/lib/auth/context";
import { addDaysToKey, todayKeyIST } from "@/lib/format";
import { getScheduleBoard } from "@/server/services/operations";

/** Accept only real calendar dates in YYYY-MM-DD form. */
function validDateKey(value: string | undefined): string | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value ? value : undefined;
}

export default async function AdminSchedulePage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const ctx = await requirePageContext(["SOCIETY_ADMIN"]);
  const { date } = await searchParams;
  const board = await getScheduleBoard(ctx, validDateKey(date));

  return (
    <>
      <PageHeader title="Schedule" description="See what is booked for each delivery window and assign runners." />
      <DateNavigation
        basePath="/admin/schedule"
        dateKey={board.dateKey}
        label={board.dateLabel}
        prevKey={addDaysToKey(board.dateKey, -1)}
        nextKey={addDaysToKey(board.dateKey, 1)}
        todayKey={todayKeyIST()}
      />

      {board.slots.length === 0 ? (
        <EmptyState title="No delivery windows on this day">Windows for this date have not been published. Try another day.</EmptyState>
      ) : (
        <>
          <section aria-label="Delivery windows">
            <SectionHeader title="Windows" />
            <ul className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
              {board.slots.map((s) => (
                <li key={s.id} className="bg-surface px-4 py-3">
                  <p className="text-sm font-semibold">{s.windowLabel}</p>
                  <p className="mt-1 text-xs text-muted">
                    {s.booked} / {s.capacity} booked
                  </p>
                  <div className="mt-2">
                    <CapacityMeter booked={s.booked} capacity={s.capacity} />
                  </div>
                  {s.atCapacity ? <p className="mt-2 text-xs font-medium text-[#8f362e]">At capacity: no more bookings possible</p> : null}
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-8">
            <SectionHeader title={`Parcels (${board.rows.length})`} />
            {board.rows.length === 0 ? (
              <EmptyState title="Nothing booked for this day yet">Parcels appear here once residents choose a window on this date.</EmptyState>
            ) : (
              <ScheduleBoard rows={board.rows} runners={board.runners} />
            )}
          </section>
        </>
      )}
    </>
  );
}
