import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { MetricStrip, MetricTile } from "@/components/ui/metric";
import { PageHeader } from "@/components/ui/page-header";
import { requirePlatformPage } from "@/lib/auth/context";
import { listSocieties } from "@/server/services/platform";

const day = (d: Date) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(d);

function Status({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border border-line px-2 py-0.5 text-xs font-medium ${active ? "bg-success-bg text-[#1f5c3a]" : "bg-subtle-bg text-muted"}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {active ? "Active" : "Deactivated"}
    </span>
  );
}

export default async function PlatformHomePage() {
  const ctx = await requirePlatformPage();
  const societies = await listSocieties(ctx);
  const sum = (f: (s: (typeof societies)[number]) => number) => societies.reduce((n, s) => n + f(s), 0);

  return (
    <>
      <PageHeader
        title="Societies"
        description="Every society on ParcelSlot. You see counts and account details only, never residents or parcels."
        action={
          <Link href="/platform/societies/new" className={buttonStyles("primary")}>
            New society
          </Link>
        }
      />

      <MetricStrip className="grid-cols-2 sm:grid-cols-4">
        <MetricTile icon="grid" label="Societies" value={societies.length} hint={`${societies.filter((s) => s.isActive).length} active`} />
        <MetricTile icon="box" label="Flats" value={sum((s) => s.flats)} />
        <MetricTile icon="users" label="Residents" value={sum((s) => s.residents)} />
        <MetricTile icon="chart" label="Parcels, last 30 days" value={sum((s) => s.parcels30d)} />
      </MetricStrip>

      <section className="mt-8">
        {societies.length === 0 ? (
          <EmptyState title="No societies yet" action={<Link href="/platform/societies/new" className={buttonStyles("primary")}>Create the first society</Link>}>
            Create a society and its first admin. The admin then adds residents, staff and delivery windows.
          </EmptyState>
        ) : (
          <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-[0_18px_40px_-30px_rgba(15,23,42,0.35)]">
            <table className="hidden w-full text-left text-sm md:table">
              <caption className="sr-only">Societies</caption>
              <thead className="border-b border-line bg-subtle-bg text-xs text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Society</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">First admin</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Flats</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Residents</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Team</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Parcels (30 d)</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Created</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {societies.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3">
                      <Link href={`/platform/societies/${s.id}`} className="font-medium text-forest underline underline-offset-2">
                        {s.name}
                      </Link>
                      <span className="block font-mono text-xs text-muted">{s.slug}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{s.adminEmail ?? "–"}</td>
                    <td className="px-4 py-3">{s.flats}</td>
                    <td className="px-4 py-3">{s.residents}</td>
                    <td className="px-4 py-3">{s.team}</td>
                    <td className="px-4 py-3">{s.parcels30d}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs">{day(s.createdAt)}</td>
                    <td className="px-4 py-3"><Status active={s.isActive} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="divide-y divide-line md:hidden">
              {societies.map((s) => (
                <li key={s.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/platform/societies/${s.id}`} className="font-medium text-forest underline underline-offset-2">
                      {s.name}
                    </Link>
                    <Status active={s.isActive} />
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {s.flats} flats · {s.residents} residents · {s.parcels30d} parcels (30 d)
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}
