import { ResetPasswordForm } from "@/components/admin/reset-password-form";
import { ToggleActiveForm } from "@/components/admin/toggle-active-form";
import { ROLE_LABEL } from "@/lib/auth/roles";
import type { PersonRow } from "@/server/services/people";

function Status({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border border-line px-2 py-0.5 text-xs font-medium ${active ? "bg-success-bg text-forest-dark" : "bg-subtle-bg text-muted"}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {active ? "Active" : "Deactivated"}
    </span>
  );
}

export function PeopleTable({ rows, showFlat }: { rows: PersonRow[]; showFlat: boolean }) {
  const canToggle = (r: PersonRow) => r.role !== "SOCIETY_ADMIN";
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <table className="hidden w-full text-left text-sm md:table">
        <caption className="sr-only">People</caption>
        <thead className="border-b border-line bg-subtle-bg text-xs text-muted">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">Name</th>
            {showFlat ? <th scope="col" className="px-4 py-2.5 font-medium">Flat</th> : <th scope="col" className="px-4 py-2.5 font-medium">Role</th>}
            <th scope="col" className="px-4 py-2.5 font-medium">Email</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.membershipId} className="align-top">
              <td className="px-4 py-3">
                {r.name}
                {r.phone ? <span className="block text-xs text-muted">{r.phone}</span> : null}
              </td>
              <td className="px-4 py-3">{showFlat ? (r.flatLabel ?? "–") : ROLE_LABEL[r.role]}</td>
              <td className="px-4 py-3 font-mono text-xs">{r.email}</td>
              <td className="px-4 py-3"><Status active={r.isActive} /></td>
              <td className="px-4 py-3">
                {canToggle(r) ? (
                  <div className="flex flex-col items-start gap-1">
                    <ToggleActiveForm membershipId={r.membershipId} name={r.name} isActive={r.isActive} />
                    <ResetPasswordForm membershipId={r.membershipId} name={r.name} />
                  </div>
                ) : (
                  <span className="text-xs text-muted">Not editable here</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="divide-y divide-line md:hidden">
        {rows.map((r) => (
          <li key={r.membershipId} className="space-y-2 px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{r.name}</p>
                <p className="truncate font-mono text-xs text-muted">{r.email}</p>
                <p className="text-xs text-muted">{showFlat ? `Flat ${r.flatLabel ?? "–"}` : ROLE_LABEL[r.role]}</p>
              </div>
              <Status active={r.isActive} />
            </div>
            {canToggle(r) ? (
              <div className="flex flex-wrap items-start gap-2">
                <ToggleActiveForm membershipId={r.membershipId} name={r.name} isActive={r.isActive} />
                <ResetPasswordForm membershipId={r.membershipId} name={r.name} />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
