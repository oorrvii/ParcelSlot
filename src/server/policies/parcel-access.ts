import type { Parcel, ParcelStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { AuthContext } from "@/lib/auth/types";
import { parcelScope } from "@/server/policies/parcel-scope";

/**
 * Returns the parcel only if the caller may see it. Otherwise NOT_FOUND
 * (deliberately not FORBIDDEN, so we never confirm that another user's parcel exists).
 */
export async function getParcelForContext(ctx: AuthContext, parcelId: string): Promise<Parcel> {
  const parcel = await db.parcel.findFirst({
    where: { AND: [{ id: parcelId }, parcelScope(ctx)] },
  });
  if (!parcel) throw new AppError("NOT_FOUND");
  return parcel;
}

export async function listParcelsForContext(
  ctx: AuthContext,
  opts: { status?: ParcelStatus; take?: number } = {},
): Promise<Parcel[]> {
  return db.parcel.findMany({
    where: { AND: [parcelScope(ctx), opts.status ? { status: opts.status } : {}] },
    orderBy: { receivedAt: "desc" },
    take: Math.min(opts.take ?? 100, 200),
  });
}
