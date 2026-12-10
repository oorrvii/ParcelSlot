import Link from "next/link";
import { ImportResidentsForm } from "@/components/admin/import-residents-form";
import { PageHeader } from "@/components/ui/page-header";
import { requirePageContext } from "@/lib/auth/context";

export default async function ImportResidentsPage() {
  await requirePageContext(["SOCIETY_ADMIN"]);
  return (
    <>
      <Link href="/admin/residents" className="text-sm text-forest underline underline-offset-2">
        ← Residents and flats
      </Link>
      <div className="mt-3">
        <PageHeader title="Import residents" description="Add many residents at once from a spreadsheet saved as CSV." />
      </div>
      <div className="max-w-3xl space-y-6">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Download the template and fill in one row per resident (Excel or Google Sheets, then Save as CSV).</li>
          <li>Upload it and check the preview. Nothing is saved yet.</li>
          <li>Confirm. Buildings and flats are created if they are new, and each resident gets a temporary password.</li>
        </ol>
        <ImportResidentsForm />
      </div>
    </>
  );
}
