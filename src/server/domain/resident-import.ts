import { importRowSchema, type ImportRow } from "@/lib/validation/import";

export const MAX_IMPORT_ROWS = 300;
export type RowError = { row: number; message: string };
export type MappedTable = { rows: ImportRow[]; errors: RowError[]; total: number };

type Field = "name" | "email" | "phone" | "building" | "flatNumber";

const HEADERS: Record<string, Field> = {
  name: "name", "full name": "name", fullname: "name", resident: "name",
  email: "email", "email address": "email", "e-mail": "email",
  phone: "phone", mobile: "phone", "phone number": "phone", "mobile number": "phone",
  building: "building", tower: "building", block: "building", wing: "building",
  flat: "flatNumber", "flat number": "flatNumber", "flat no": "flatNumber", "flat no.": "flatNumber", flatnumber: "flatNumber", flat_number: "flatNumber", unit: "flatNumber",
};

const norm = (h: string) => h.trim().toLowerCase();

/**
 * Turns a parsed CSV (first row = header) into valid resident rows plus row-level errors.
 * Row numbers match what you see in a spreadsheet (the header is row 1).
 */
export function mapResidentTable(table: string[][]): MappedTable {
  const header = table[0] ?? [];
  const column: Partial<Record<Field, number>> = {};
  header.forEach((h, i) => {
    const key = HEADERS[norm(h)];
    if (key && column[key] === undefined) column[key] = i;
  });

  const required: Field[] = ["name", "email", "building", "flatNumber"];
  const missing = required.filter((k) => column[k] === undefined);
  if (missing.length > 0) {
    const label: Record<Field, string> = { name: "name", email: "email", phone: "phone", building: "building", flatNumber: "flat" };
    return {
      rows: [],
      errors: [{ row: 1, message: `Missing column: ${missing.map((m) => label[m]).join(", ")}. Expected: name, email, phone (optional), building, flat.` }],
      total: 0,
    };
  }

  const dataRows = table
    .slice(1)
    .map((cells, i) => ({ cells, row: i + 2 }))
    .filter(({ cells }) => cells.some((c) => c.trim() !== ""));
  if (dataRows.length === 0) return { rows: [], errors: [{ row: 1, message: "The file has no residents in it." }], total: 0 };
  if (dataRows.length > MAX_IMPORT_ROWS) {
    return {
      rows: [],
      errors: [{ row: 1, message: `The file has ${dataRows.length} residents. Import at most ${MAX_IMPORT_ROWS} at a time: split it into smaller files.` }],
      total: dataRows.length,
    };
  }

  const rows: ImportRow[] = [];
  const errors: RowError[] = [];
  const seen = new Map<string, number>();

  for (const { cells, row } of dataRows) {
    const get = (k: Field): string | undefined => (column[k] === undefined ? undefined : (cells[column[k]!] ?? ""));
    const parsed = importRowSchema.safeParse({
      name: get("name") ?? "",
      email: get("email") ?? "",
      phone: get("phone"),
      building: get("building") ?? "",
      flatNumber: get("flatNumber") ?? "",
    });
    if (!parsed.success) {
      errors.push({ row, message: parsed.error.issues[0]?.message ?? "This row is not valid." });
      continue;
    }
    const firstSeen = seen.get(parsed.data.email);
    if (firstSeen !== undefined) {
      errors.push({ row, message: `Duplicate email (already used on row ${firstSeen}).` });
      continue;
    }
    seen.set(parsed.data.email, row);
    rows.push(parsed.data);
  }

  return { rows, errors, total: dataRows.length };
}

export const RESIDENT_TEMPLATE_CSV =
  "name,email,phone,building,flat\r\nAsha Rao,asha@example.com,9876543210,A,304\r\nVikram Shah,vikram@example.com,,B,102\r\n";
