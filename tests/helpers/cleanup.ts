import { db } from "@/lib/db";

/** Removes societies created by a test, in foreign-key order. Users are deleted separately by email. */
export async function deleteSocieties(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await db.auditLog.deleteMany({ where: { societyId: { in: ids } } });
  await db.deliverySlot.deleteMany({ where: { societyId: { in: ids } } });
  await db.societyMembership.deleteMany({ where: { societyId: { in: ids } } });
  await db.flat.deleteMany({ where: { societyId: { in: ids } } });
  await db.building.deleteMany({ where: { societyId: { in: ids } } });
  await db.society.deleteMany({ where: { id: { in: ids } } });
}
