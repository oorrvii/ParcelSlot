import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/csv";
import { MAX_IMPORT_ROWS, RESIDENT_TEMPLATE_CSV, mapResidentTable } from "@/server/domain/resident-import";

describe("parseCsv", () => {
  it("reads plain rows with LF or CRLF endings", () => {
    expect(parseCsv("a,b\n1,2\n")).toEqual([["a", "b"], ["1", "2"]]);
    expect(parseCsv("a,b\r\n1,2\r\n")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("handles quotes, commas and newlines inside quotes, and doubled quotes", () => {
    expect(parseCsv('name,note\n"Rao, Asha","say ""hi""\nthere"\n')).toEqual([["name", "note"], ["Rao, Asha", 'say "hi"\nthere']]);
  });

  it("ignores a byte-order mark and keeps empty cells", () => {
    expect(parseCsv("\uFEFFa,b,c\n1,,3")).toEqual([["a", "b", "c"], ["1", "", "3"]]);
  });

  it("detects semicolon-separated files", () => {
    expect(parseCsv("a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
  });
});

describe("mapResidentTable", () => {
  const ok = [
    ["Name", "Email", "Phone", "Building", "Flat"],
    ["Asha Rao", " ASHA@Example.com ", "9876543210", "A", "304"],
    ["Vikram Shah", "vikram@example.com", "", "B", "102"],
  ];

  it("accepts valid rows, lower-cases emails and treats an empty phone as missing", () => {
    const r = mapResidentTable(ok);
    expect(r.errors).toEqual([]);
    expect(r.total).toBe(2);
    expect(r.rows[0]).toMatchObject({ name: "Asha Rao", email: "asha@example.com", phone: "9876543210", building: "A", flatNumber: "304" });
    expect(r.rows[1]?.phone).toBeUndefined();
  });

  it("understands common header names in any order", () => {
    const r = mapResidentTable([["Flat No", "Tower", "Email Address", "Full Name"], ["12", "C", "x@example.com", "Xavier Dias"]]);
    expect(r.errors).toEqual([]);
    expect(r.rows[0]).toMatchObject({ name: "Xavier Dias", email: "x@example.com", building: "C", flatNumber: "12" });
  });

  it("reports missing columns once", () => {
    const r = mapResidentTable([["name", "email"], ["A B", "a@example.com"]]);
    expect(r.rows).toEqual([]);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]?.message).toMatch(/Missing column: building, flat/);
  });

  it("reports row-level problems with spreadsheet row numbers and keeps the good rows", () => {
    const r = mapResidentTable([
      ["name", "email", "building", "flat"],
      ["Good One", "good@example.com", "A", "101"],
      ["X", "not-an-email", "A", "102"],
      ["Bad Flat", "bad@example.com", "A", "1 02"],
      ["Dup Person", "GOOD@example.com", "A", "103"],
    ]);
    expect(r.rows).toHaveLength(1);
    expect(r.errors.map((e) => e.row)).toEqual([3, 4, 5]);
    expect(r.errors[2]?.message).toMatch(/Duplicate email \(already used on row 2\)/);
  });

  it("ignores blank lines and rejects an empty file", () => {
    expect(mapResidentTable([["name", "email", "building", "flat"], ["", "", "", ""]]).errors[0]?.message).toMatch(/no residents/);
    const r = mapResidentTable([["name", "email", "building", "flat"], ["", "", "", ""], ["Asha Rao", "a@example.com", "A", "1"]]);
    expect(r.rows).toHaveLength(1);
  });

  it("refuses more than the maximum number of rows", () => {
    const table = [["name", "email", "building", "flat"], ...Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => [`Person ${i}`, `p${i}@example.com`, "A", String(i)])];
    const r = mapResidentTable(table);
    expect(r.rows).toEqual([]);
    expect(r.errors[0]?.message).toMatch(/at most 300/);
  });

  it("the downloadable template is itself a valid import", () => {
    const r = mapResidentTable(parseCsv(RESIDENT_TEMPLATE_CSV));
    expect(r.errors).toEqual([]);
    expect(r.rows).toHaveLength(2);
  });
});
