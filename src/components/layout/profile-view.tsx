import { ChangePasswordForm } from "@/components/account/change-password-form";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { ROLE_LABEL } from "@/lib/auth/roles";
import type { AuthContext } from "@/lib/auth/types";
import { db } from "@/lib/db";
import { formatFlatLabel } from "@/lib/format";

export async function ProfileView({ ctx }: { ctx: AuthContext }) {
  const [user, flat] = await Promise.all([
    db.user.findUnique({ where: { id: ctx.userId }, select: { phone: true } }),
    ctx.flatId
      ? db.flat.findFirst({ where: { id: ctx.flatId, societyId: ctx.societyId }, include: { building: true } })
      : Promise.resolve(null),
  ]);

  const rows: Array<[string, string]> = [
    ["Name", ctx.userName],
    ["Email", ctx.email],
    ["Phone", user?.phone ?? "Not provided"],
    ["Role", ROLE_LABEL[ctx.role]],
    ["Society", ctx.societyName],
  ];
  if (flat) rows.push(["Flat", formatFlatLabel(flat.building.name, flat.flatNumber)]);

  return (
    <>
      <PageHeader title="Profile" description="Your account details." />
      <dl className="max-w-xl divide-y divide-line rounded-lg border border-line bg-surface text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-muted">{label}</dt>
            <dd className="min-w-0 truncate text-right">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-10 max-w-xl">
        <SectionHeader title="Change password" />
        <ChangePasswordForm />
      </section>
    </>
  );
}
