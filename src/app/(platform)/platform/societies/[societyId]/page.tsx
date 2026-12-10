import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ResetAdminPasswordForm, ToggleSocietyActiveForm } from "@/components/platform/society-actions";
import { MetricStrip, MetricTile } from "@/components/ui/metric";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { requirePlatformPage } from "@/lib/auth/context";
import { AppError } from "@/lib/errors";
import { getSocietyDetail, type SocietyDetail } from "@/server/services/platform";

export default async function SocietyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ societyId: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const ctx = await requirePlatformPage();
  const { societyId } = await params;
  const { created } = await searchParams;
  if (!z.string().uuid().safeParse(societyId).success) notFound();

  let society: SocietyDetail;
  try {
    society = await getSocietyDetail(ctx, societyId);
  } catch (e) {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  }

  return (
    <>
      <Link href="/platform" className="text-sm text-forest underline underline-offset-2">
        ← Societies
      </Link>
      {created ? (
        <p role="status" className="mt-3 rounded-md border border-line border-l-4 border-l-forest bg-surface px-3 py-2 text-sm">
          Society created. Share the admin&apos;s email and temporary password with them securely. They sign in at the usual sign-in page.
        </p>
      ) : null}
      <div className="mt-3">
        <PageHeader title={society.name} description={`${society.slug}${society.address ? ` · ${society.address}` : ""}${society.isActive ? "" : " · Deactivated"}`} />
      </div>

      <MetricStrip className="grid-cols-2 sm:grid-cols-4">
        <MetricTile icon="box" label="Flats" value={society.flats} />
        <MetricTile icon="users" label="Residents" value={society.residents} />
        <MetricTile icon="briefcase" label="Team" value={society.team} />
        <MetricTile icon="chart" label="Parcels, last 30 days" value={society.parcels30d} />
      </MetricStrip>

      <section className="mt-8">
        <SectionHeader title="Society admins" />
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {society.admins.map((a) => (
            <li key={a.membershipId} className="flex flex-wrap items-start justify-between gap-4 px-4 py-3">
              <div>
                <p className="text-sm font-medium">{a.name}</p>
                <p className="font-mono text-xs text-muted">{a.email}</p>
                {!a.isActive ? <p className="text-xs text-muted">Deactivated</p> : null}
              </div>
              <ResetAdminPasswordForm membershipId={a.membershipId} name={a.name} />
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <SectionHeader title="Access" />
        <div className="max-w-xl rounded-xl border border-line bg-surface p-4">
          <p className="mb-3 text-sm text-muted">
            {society.isActive ? "Everyone in this society can sign in." : "Nobody in this society can sign in right now."}
          </p>
          <ToggleSocietyActiveForm societyId={society.id} name={society.name} isActive={society.isActive} />
        </div>
      </section>
    </>
  );
}
