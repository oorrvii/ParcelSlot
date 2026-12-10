import { AddPersonForm } from "@/components/admin/add-person-form";
import { PeopleTable } from "@/components/admin/people-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { requirePageContext } from "@/lib/auth/context";
import { listTeam } from "@/server/services/people";

export default async function AdminTeamPage() {
  const ctx = await requirePageContext(["SOCIETY_ADMIN"]);
  const team = await listTeam(ctx);

  return (
    <>
      <PageHeader title="Team" description="Receiving staff and runners for your society." />

      <section>
        <SectionHeader title="Add a team member" />
        <AddPersonForm kind="team" />
      </section>

      <section className="mt-10">
        <SectionHeader title={`Team (${team.length})`} />
        {team.length === 0 ? <EmptyState title="No team members yet" /> : <PeopleTable rows={team} showFlat={false} />}
      </section>
    </>
  );
}
