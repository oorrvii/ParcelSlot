import { cache } from "react";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { readSession } from "@/lib/auth/session";
import type { AuthContext, PlatformContext } from "@/lib/auth/types";

/**
 * Resolve the signed-in user's active membership from the database.
 * The role and society come from the DB, never from the cookie or the client.
 * Wrapped in cache() so layout + page share one lookup per request.
 */
export const getAuthContext = cache(async (): Promise<AuthContext> => {
  const session = await readSession();
  if (!session || !session.membershipId) throw new AppError("UNAUTHENTICATED");

  const membership = await db.societyMembership.findFirst({
    where: {
      id: session.membershipId,
      userId: session.userId,
      isActive: true,
      user: { isActive: true },
      society: { isActive: true },
    },
    include: {
      user: { select: { name: true, email: true } },
      society: { select: { name: true } },
    },
  });
  if (!membership) throw new AppError("UNAUTHENTICATED");

  return {
    userId: membership.userId,
    userName: membership.user.name,
    email: membership.user.email,
    membershipId: membership.id,
    societyId: membership.societyId,
    societyName: membership.society.name,
    role: membership.role,
    flatId: membership.flatId,
  };
});

/** For server components/pages: redirects instead of throwing. */
export async function requirePageContext(allowed?: readonly Role[]): Promise<AuthContext> {
  let ctx: AuthContext;
  try {
    ctx = await getAuthContext();
  } catch (e) {
    if (e instanceof AppError) redirect("/login");
    throw e;
  }
  if (allowed && !allowed.includes(ctx.role)) redirect("/forbidden");
  return ctx;
}

/** Resolves the signed-in platform owner from the database (the cookie only says who they are). */
export const getPlatformContext = cache(async (): Promise<PlatformContext> => {
  const session = await readSession();
  if (!session) throw new AppError("UNAUTHENTICATED");

  const user = await db.user.findFirst({
    where: { id: session.userId, isActive: true },
    select: {
      id: true,
      name: true,
      email: true,
      isPlatformOwner: true,
      memberships: { where: { isActive: true, society: { isActive: true } }, select: { id: true }, take: 1 },
    },
  });
  if (!user) throw new AppError("UNAUTHENTICATED");
  if (!user.isPlatformOwner) throw new AppError("FORBIDDEN");
  return { userId: user.id, name: user.name, email: user.email, hasMembership: user.memberships.length > 0 };
});

/** For platform pages: redirects instead of throwing. */
export async function requirePlatformPage(): Promise<PlatformContext> {
  try {
    return await getPlatformContext();
  } catch (e) {
    if (e instanceof AppError) redirect(e.code === "FORBIDDEN" ? "/forbidden" : "/login");
    throw e;
  }
}
