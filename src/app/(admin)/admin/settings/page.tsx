import Link from "next/link";
import { SettingsForm } from "@/components/admin/settings-form";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { requirePageContext } from "@/lib/auth/context";
import { getSocietySettings } from "@/server/services/settings";

export default async function AdminSettingsPage() {
  const ctx = await requirePageContext(["SOCIETY_ADMIN"]);
  const s = await getSocietySettings(ctx);

  return (
    <>
      <PageHeader title="Settings" description="Society details and delivery rules." />

      <section>
        <SectionHeader title="Society and booking rules" />
        <SettingsForm name={s.name} address={s.address} bookingCutoffMinutes={s.bookingCutoffMinutes} defaultSlotCapacity={s.defaultSlotCapacity} />
      </section>

      <section className="mt-10">
        <SectionHeader title="More" />
        <ul className="max-w-xl divide-y divide-line rounded-lg border border-line bg-surface">
          <li>
            <Link href="/admin/settings/windows" className="block px-4 py-3 hover:bg-subtle-bg">
              <span className="text-sm font-semibold text-forest underline underline-offset-2">Delivery windows</span>
              <span className="mt-0.5 block text-xs text-muted">Create windows, change capacity, close a window.</span>
            </Link>
          </li>
          <li>
            <Link href="/admin/settings/audit" className="block px-4 py-3 hover:bg-subtle-bg">
              <span className="text-sm font-semibold text-forest underline underline-offset-2">Audit log</span>
              <span className="mt-0.5 block text-xs text-muted">Who did what, and when.</span>
            </Link>
          </li>
        </ul>
      </section>
    </>
  );
}
