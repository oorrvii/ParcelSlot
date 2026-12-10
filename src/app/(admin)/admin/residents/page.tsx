import Link from "next/link";
import { AddPersonForm } from "@/components/admin/add-person-form";
import { PeopleTable } from "@/components/admin/people-table";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search-input";
import { requirePageContext } from "@/lib/auth/context";
import { getBuildingSummaries, listResidents } from "@/server/services/people";

export default async function AdminResidentsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const ctx = await requirePageContext(["SOCIETY_ADMIN"]);
  const q = ((await searchParams).q ?? "").trim().slice(0, 60);
  const [residents, buildings] = await Promise.all([listResidents(ctx, q || undefined), getBuildingSummaries(ctx)]);

  return (
    <>
      <PageHeader
        title="Residents and flats"
        description="Add residents and manage who can sign in."
        action={
          <Link href="/admin/residents/import" className={buttonStyles("secondary")}>
            Import from CSV
          </Link>
        }
      />

      <section aria-label="Buildings">
        <SectionHeader title="Buildings" />
        {buildings.length === 0 ? (
          <EmptyState title="No buildings yet">Buildings and flats are created automatically when you add a resident.</EmptyState>
        ) : (
          <ul className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {buildings.map((b) => (
              <li key={b.name} className="bg-surface px-4 py-3">
                <p className="text-sm font-semibold">Building {b.name}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {b.flats} flats · {b.residents} active residents
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <SectionHeader title="Add a resident" />
        <AddPersonForm kind="resident" />
      </section>

      <section className="mt-10">
        <SectionHeader title={`Residents (${residents.length})`} />
        <div className="mb-3">
          <SearchInput defaultValue={q} placeholder="Search name, email or flat number" />
        </div>
        {residents.length === 0 ? (
          <EmptyState title={q ? "No residents match that search" : "No residents yet"}>
            {q ? "Try a different name, email or flat number." : "Use the form above to add the first resident."}
          </EmptyState>
        ) : (
          <PeopleTable rows={residents} showFlat />
        )}
      </section>
    </>
  );
}
