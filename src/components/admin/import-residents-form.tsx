"use client";

import { useActionState, useState } from "react";
import { Button, buttonStyles } from "@/components/ui/button";
import { inputClass } from "@/components/ui/form-field";
import { confirmImportAction, previewImportAction, type ImportState, type PreviewState } from "@/features/admin/import-actions";
import { toCsv } from "@/lib/csv";

export function ImportResidentsForm() {
  // Changing the key starts over with an empty form.
  const [run, setRun] = useState(0);
  return <ImportFlow key={run} onRestart={() => setRun((n) => n + 1)} />;
}

function ImportFlow({ onRestart }: { onRestart: () => void }) {
  const [preview, previewAction, previewing] = useActionState(previewImportAction, {} as PreviewState);
  const [result, confirmAction, importing] = useActionState(confirmImportAction, {} as ImportState);

  // ---- step 3: result
  if (result.created) {
    const created = result.created;
    const download = () => {
      const csv = toCsv(["name", "email", "flat", "temporary_password"], created.map((c) => [c.name, c.email, c.flatLabel, c.tempPassword]));
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "resident-temporary-passwords.csv";
      a.click();
      URL.revokeObjectURL(url);
    };
    return (
      <div className="space-y-5">
        <p role="status" className="rounded-xl border border-line border-l-4 border-l-forest bg-surface px-4 py-3 text-sm">
          <span className="font-semibold">
            {created.length} {created.length === 1 ? "resident" : "residents"} imported.
          </span>{" "}
          {result.skipped && result.skipped.length > 0 ? `${result.skipped.length} skipped because they already have an account.` : ""}
        </p>
        {created.length > 0 ? (
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-sm font-semibold">Temporary passwords</p>
            <p className="mt-1 text-sm text-muted">
              Each person was given a random temporary password. <strong>This is the only time they are shown</strong>, so download the list now and share
              each password securely. People can change it on their Profile page.
            </p>
            <Button type="button" onClick={download} className="mt-3">
              Download passwords (CSV)
            </Button>
          </div>
        ) : null}
        {result.skipped && result.skipped.length > 0 ? (
          <details className="rounded-xl border border-line bg-surface p-4 text-sm">
            <summary className="cursor-pointer font-medium">Skipped ({result.skipped.length})</summary>
            <ul className="mt-2 space-y-1 text-muted">
              {result.skipped.map((s) => (
                <li key={s.email}>
                  <span className="font-mono text-xs">{s.email}</span>: {s.reason}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        <Button type="button" variant="secondary" onClick={onRestart}>
          Import another file
        </Button>
      </div>
    );
  }

  // ---- step 2: preview
  if (preview.rows) {
    const rows = preview.rows;
    const errors = preview.errors ?? [];
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-line bg-surface p-4 text-sm">
          <p className="font-semibold">{preview.fileName}</p>
          <p className="mt-1">
            <span className="font-semibold">
              {rows.length} {rows.length === 1 ? "resident" : "residents"} ready to import
            </span>
            {errors.length > 0 ? <span className="text-danger">, {errors.length} with problems</span> : null}
            <span className="text-muted"> (out of {preview.total} rows)</span>
          </p>
        </div>

        {errors.length > 0 ? (
          <div role="alert" className="rounded-xl border border-line border-l-4 border-l-danger bg-surface p-4 text-sm">
            <p className="font-semibold">These rows will be left out until you fix them in the file</p>
            <ul className="mt-2 max-h-48 space-y-1 overflow-auto text-muted">
              {errors.map((e) => (
                <li key={`${e.row}-${e.message}`}>
                  Row {e.row}: {e.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {rows.length > 0 ? (
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">First residents in the file</caption>
              <thead className="border-b border-line bg-subtle-bg text-xs text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Name</th>
                  <th scope="col" className="hidden px-4 py-2.5 font-medium sm:table-cell">Email</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Flat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.slice(0, 8).map((r) => (
                  <tr key={r.email}>
                    <td className="px-4 py-2.5">{r.name}</td>
                    <td className="hidden px-4 py-2.5 font-mono text-xs sm:table-cell">{r.email}</td>
                    <td className="px-4 py-2.5">
                      {r.building}-{r.flatNumber}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > 8 ? <p className="border-t border-line px-4 py-2 text-xs text-muted">and {rows.length - 8} more</p> : null}
          </div>
        ) : null}

        {result.error ? (
          <p role="alert" className="text-sm text-danger">
            {result.error}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-3">
          {rows.length > 0 ? (
            <form action={confirmAction}>
              <input type="hidden" name="rows" value={JSON.stringify(rows)} />
              <Button type="submit" loading={importing}>
                Import {rows.length} {rows.length === 1 ? "resident" : "residents"}
              </Button>
            </form>
          ) : null}
          <Button type="button" variant="secondary" onClick={onRestart} disabled={importing}>
            Choose a different file
          </Button>
        </div>
      </div>
    );
  }

  // ---- step 1: choose a file
  return (
    <form action={previewAction} className="space-y-4 rounded-xl border border-line bg-surface p-5">
      <div>
        <label htmlFor="file" className="mb-1 block text-sm font-medium">
          CSV file
        </label>
        <input id="file" name="file" type="file" accept=".csv,text/csv" className={`${inputClass} py-2`} />
        <p className="mt-1 text-xs text-muted">Columns: name, email, phone (optional), building, flat. Up to 300 residents per file.</p>
      </div>
      {preview.error ? (
        <p role="alert" className="text-sm text-danger">
          {preview.error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={previewing}>
          Preview import
        </Button>
        <a href="/api/admin/residents/template" className={buttonStyles("secondary")}>
          Download template
        </a>
      </div>
    </form>
  );
}
