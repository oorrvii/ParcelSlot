import type { Prisma, Role } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { can } from "@/lib/permissions";

export type ScopeInput = { societyId: string; role: Role; membershipId: string; userId: string };

/**
 * The ONLY place that decides which parcels a user may see.
 * Every parcel query must include this in its `where` (see parcel-access.ts).
 *  - Staff/admin: every parcel in their own society.
 *  - Resident: only parcels addressed to their own membership.
 *  - Runner: only parcels they have been assigned.
 */
export function parcelScope(ctx: ScopeInput): Prisma.ParcelWhereInput {
  const base: Prisma.ParcelWhereInput = { societyId: ctx.societyId };

  if (can(ctx.role, "parcel:read:society")) return base;

  if (can(ctx.role, "parcel:read:own")) {
    return { ...base, residentMembershipId: ctx.membershipId };
  }

  if (can(ctx.role, "delivery:run:assigned")) {
    return {
      ...base,
      assignments: { some: { societyId: ctx.societyId, runnerUserId: ctx.userId } },
    };
  }

  throw new AppError("FORBIDDEN");
}
