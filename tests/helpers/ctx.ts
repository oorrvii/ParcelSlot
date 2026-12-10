import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import type { AuthContext } from "@/lib/auth/types";

async function toContext(where: { id: string } | { user: { email: string }; role: Role }): Promise<AuthContext> {
  const m = await db.societyMembership.findFirstOrThrow({ where, include: { user: true, society: true } });
  return {
    userId: m.userId,
    userName: m.user.name,
    email: m.user.email,
    membershipId: m.id,
    societyId: m.societyId,
    societyName: m.society.name,
    role: m.role,
    flatId: m.flatId,
  };
}

/** Build an AuthContext for a seeded demo account, the same way the app resolves it. */
export function ctxFor(email: string, role: Role): Promise<AuthContext> {
  return toContext({ user: { email }, role });
}

export function ctxForMembership(membershipId: string): Promise<AuthContext> {
  return toContext({ id: membershipId });
}
