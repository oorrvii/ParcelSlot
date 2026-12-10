import { ChangePasswordForm } from "@/components/account/change-password-form";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { changePlatformPasswordAction } from "@/features/platform/actions";
import { requirePlatformPage } from "@/lib/auth/context";

export default async function PlatformProfilePage() {
  const ctx = await requirePlatformPage();
  return (
    <>
      <PageHeader title="Profile" description="Your platform-owner account." />
      <dl className="max-w-xl divide-y divide-line rounded-xl border border-line bg-surface text-sm">
        <div className="flex justify-between gap-4 px-4 py-3">
          <dt className="text-muted">Name</dt>
          <dd>{ctx.name}</dd>
        </div>
        <div className="flex justify-between gap-4 px-4 py-3">
          <dt className="text-muted">Email</dt>
          <dd className="font-mono">{ctx.email}</dd>
        </div>
        <div className="flex justify-between gap-4 px-4 py-3">
          <dt className="text-muted">Role</dt>
          <dd>Platform owner</dd>
        </div>
      </dl>
      <section className="mt-10 max-w-xl">
        <SectionHeader title="Change password" />
        <ChangePasswordForm action={changePlatformPasswordAction} />
      </section>
    </>
  );
}
