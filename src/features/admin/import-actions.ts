"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formText, runAsUser } from "@/features/shared/run-action";
import { parseCsv } from "@/lib/csv";
import { assertCan } from "@/lib/permissions";
import { importRowSchema, type ImportRow } from "@/lib/validation/import";
import { MAX_IMPORT_ROWS, mapResidentTable, type RowError } from "@/server/domain/resident-import";
import { importResidents, type CreatedResident, type SkippedRow } from "@/server/services/resident-import";

export type PreviewState = { error?: string; fileName?: string; total?: number; rows?: ImportRow[]; errors?: RowError[] };
export type ImportState = { error?: string; created?: CreatedResident[]; skipped?: SkippedRow[] };

const MAX_FILE_BYTES = 150_000;

/** Step 1: read the file and show what would happen. Nothing is saved. */
export async function previewImportAction(_prev: PreviewState, fd: FormData): Promise<PreviewState> {
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a CSV file first." };
  if (file.size > MAX_FILE_BYTES) return { error: "That file is too large. Keep it under about 150 KB (a few hundred residents)." };
  if (!/\.csv$/i.test(file.name)) return { error: "Please upload a .csv file. In Excel or Google Sheets choose Save as, then CSV." };

  const text = await file.text();
  const result = await runAsUser(async (ctx) => {
    assertCan(ctx.role, "society:manage");
    return mapResidentTable(parseCsv(text));
  });
  if (!result.ok) return { error: result.message };
  return { fileName: file.name, total: result.value.total, rows: result.value.rows, errors: result.value.errors };
}

/** Step 2: save the rows the admin confirmed. Rows are checked again on the server. */
export async function confirmImportAction(_prev: ImportState, fd: FormData): Promise<ImportState> {
  let raw: unknown;
  try {
    raw = JSON.parse(formText(fd, "rows"));
  } catch {
    return { error: "Something went wrong reading the preview. Please upload the file again." };
  }
  const parsed = z.array(importRowSchema).min(1).max(MAX_IMPORT_ROWS).safeParse(raw);
  if (!parsed.success) return { error: "The residents to import are not valid. Please upload the file again." };

  const result = await runAsUser((ctx) => importResidents(ctx, parsed.data));
  if (!result.ok) return { error: result.message };

  revalidatePath("/admin", "layout");
  return { created: result.value.created, skipped: result.value.skipped };
}
