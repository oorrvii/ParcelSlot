import type { Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";

/** Row lock on a parcel inside a transaction. Always lock parcels in a consistent order. */
export async function lockParcel(tx: Prisma.TransactionClient, societyId: string, parcelId: string): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "Parcel" WHERE "id" = ${parcelId} AND "societyId" = ${societyId} FOR UPDATE`;
  if (rows.length === 0) throw new AppError("NOT_FOUND");
}
