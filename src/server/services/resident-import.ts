import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { AuthContext } from "@/lib/auth/types";
import { formatFlatLabel } from "@/lib/format";
import { assertCan } from "@/lib/permissions";
import type { ImportRow } from "@/lib/validation/import";
import { MAX_IMPORT_ROWS } from "@/server/domain/resident-import";
import { generateTempPassword } from "@/server/domain/temp-password";

// Temporary passwords are random and long, and people change them after signing in, so a lighter
// hashing cost keeps a 300-row import fast.
const IMPORT_BCRYPT_COST = 8;

export type CreatedResident = { name: string; email: string; flatLabel: string; tempPassword: string };
export type SkippedRow = { email: string; reason: string };

type Prepared = { row: ImportRow; tempPassword: string; passwordHash: string; userId: string; membershipId: string };

/**
 * Adds many residents at once. Buildings and flats are created when they do not exist yet.
 * People whose email already has an account are skipped. Uses a handful of queries, not one per person.
 */
export async function importResidents(ctx: AuthContext, rows: ImportRow[]): Promise<{ created: CreatedResident[]; skipped: SkippedRow[] }> {
  assertCan(ctx.role, "society:manage");
  if (rows.length === 0) throw new AppError("VALIDATION_ERROR", "There are no residents to import.");
  if (rows.length > MAX_IMPORT_ROWS) throw new AppError("VALIDATION_ERROR", `Import at most ${MAX_IMPORT_ROWS} residents at a time.`);

  const unique = new Map<string, ImportRow>();
  for (const r of rows) if (!unique.has(r.email)) unique.set(r.email, r);
  const list = [...unique.values()];

  const existing = new Set((await db.user.findMany({ where: { email: { in: list.map((r) => r.email) } }, select: { email: true } })).map((u) => u.email));
  const skipped: SkippedRow[] = list.filter((r) => existing.has(r.email)).map((r) => ({ email: r.email, reason: "An account with this email already exists." }));
  const todo = list.filter((r) => !existing.has(r.email));
  if (todo.length === 0) return { created: [], skipped };

  const prepared: Prepared[] = [];
  for (const r of todo) {
    const tempPassword = generateTempPassword();
    prepared.push({ row: r, tempPassword, passwordHash: await bcrypt.hash(tempPassword, IMPORT_BCRYPT_COST), userId: randomUUID(), membershipId: randomUUID() });
  }

  const created = await db.$transaction(
    async (tx) => {
      // buildings (case-insensitive match on the name)
      const buildings = await tx.building.findMany({ where: { societyId: ctx.societyId } });
      const buildingId = new Map(buildings.map((b) => [b.name.toLowerCase(), b.id]));
      const newBuildings = new Map<string, string>();
      for (const p of prepared) {
        const key = p.row.building.toLowerCase();
        if (!buildingId.has(key) && !newBuildings.has(key)) newBuildings.set(key, p.row.building);
      }
      if (newBuildings.size > 0) {
        await tx.building.createMany({ data: [...newBuildings.values()].map((name) => ({ societyId: ctx.societyId, name })), skipDuplicates: true });
        for (const b of await tx.building.findMany({ where: { societyId: ctx.societyId } })) buildingId.set(b.name.toLowerCase(), b.id);
      }
      const buildingName = new Map<string, string>();
      for (const b of await tx.building.findMany({ where: { societyId: ctx.societyId } })) buildingName.set(b.id, b.name);

      // flats
      const flats = await tx.flat.findMany({ where: { societyId: ctx.societyId } });
      const flatId = new Map(flats.map((f) => [`${f.buildingId}|${f.flatNumber}`, f.id]));
      const newFlats = new Map<string, { buildingId: string; flatNumber: string }>();
      for (const p of prepared) {
        const bId = buildingId.get(p.row.building.toLowerCase())!;
        const key = `${bId}|${p.row.flatNumber}`;
        if (!flatId.has(key) && !newFlats.has(key)) newFlats.set(key, { buildingId: bId, flatNumber: p.row.flatNumber });
      }
      if (newFlats.size > 0) {
        await tx.flat.createMany({ data: [...newFlats.values()].map((f) => ({ societyId: ctx.societyId, ...f })), skipDuplicates: true });
        for (const f of await tx.flat.findMany({ where: { societyId: ctx.societyId } })) flatId.set(`${f.buildingId}|${f.flatNumber}`, f.id);
      }

      await tx.user.createMany({
        data: prepared.map((p) => ({ id: p.userId, name: p.row.name, email: p.row.email, phone: p.row.phone ?? null, passwordHash: p.passwordHash })),
      });
      await tx.societyMembership.createMany({
        data: prepared.map((p) => ({
          id: p.membershipId,
          societyId: ctx.societyId,
          userId: p.userId,
          flatId: flatId.get(`${buildingId.get(p.row.building.toLowerCase())!}|${p.row.flatNumber}`)!,
          role: "RESIDENT" as const,
        })),
      });
      await tx.auditLog.create({
        data: {
          societyId: ctx.societyId,
          actorUserId: ctx.userId,
          action: "RESIDENTS_IMPORTED",
          entityType: "Society",
          entityId: ctx.societyId,
          metadata: { created: prepared.length, skipped: skipped.length },
        },
      });

      return prepared.map((p): CreatedResident => {
        const bId = buildingId.get(p.row.building.toLowerCase())!;
        return {
          name: p.row.name,
          email: p.row.email,
          flatLabel: formatFlatLabel(buildingName.get(bId) ?? p.row.building, p.row.flatNumber),
          tempPassword: p.tempPassword,
        };
      });
    },
    { timeout: 30_000, maxWait: 10_000 },
  );

  return { created, skipped };
}
