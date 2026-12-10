import Link from "next/link";
import { CreateSocietyForm } from "@/components/platform/create-society-form";
import { PageHeader } from "@/components/ui/page-header";
import { requirePlatformPage } from "@/lib/auth/context";

export default async function NewSocietyPage() {
  await requirePlatformPage();
  return (
    <>
      <Link href="/platform" className="text-sm text-forest underline underline-offset-2">
        ← Societies
      </Link>
      <div className="mt-3">
        <PageHeader title="New society" description="Creates an empty society and its first admin. No demo data is added." />
      </div>
      <CreateSocietyForm />
    </>
  );
}
