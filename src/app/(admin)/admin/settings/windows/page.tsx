import Link from "next/link";
import { CreateWindowsForm } from "@/components/admin/create-windows-form";
import { WindowRowForm } from "@/components/admin/window-row-form";
import { DateNavigation } from "@/components/ui/date-navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { requirePageContext } from "@/lib/auth/context";
import { addDaysToKey, todayKeyIST } from "@/lib/format";
import { getWindowsForDate } from "@/server/services/slots";

function validDateKey(value: string | undefined): string | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value ? value : undefined;
}

export default async function DeliveryWindowsPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const ctx = await requirePageContext(["SOCIETY_ADMIN"]);
  const { date } = await searchParams;
  const data = await getWindowsForDate(ctx, validDateKey(date));
  const today = todayKeyIST();

  return (
    <>
      <Link href="/admin/settings" className="text-sm text-forest underline underline-offset-2">
        ← Settings
      </Link>
      <div className="mt-3">
        <PageHeader title="Delivery windows" description="Windows are the time slots residents choose from." />
      </div>

      <section>
        <SectionHeader title="Add windows" />
        <CreateWindowsForm defaultFrom={today} defaultTo={addDaysToKey(today, 6)} defaultCapacity={data.defaultCapacity} />
      </section>

      <section className="mt-10">
        <SectionHeader title="Windows on a day" />
        <DateNavigation
          basePath="/admin/settings/windows"
          dateKey={data.dateKey}
          label={data.dateLabel}
          prevKey={addDaysToKey(data.dateKey, -1)}
          nextKey={addDaysToKey(data.dateKey, 1)}
          todayKey={today}
        />
        {data.windows.length === 0 ? (
          <EmptyState title="No windows on this day">Use “Add windows” above to create some.</EmptyState>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {data.windows.map((w) => (
              <li key={w.id}>
                <WindowRowForm slotId={w.id} windowLabel={w.windowLabel} capacity={w.capacity} booked={w.booked} isActive={w.isActive} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
