import bcrypt from "bcryptjs";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { MAX_FAILED_LOGINS, isLocked, lockUntil } from "@/server/domain/lockout";

const BCRYPT_COST = 10;
// Compared against when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", BCRYPT_COST);

/** Count a failed attempt and lock the account when the limit is reached. */
async function recordFailure(userId: string, now: Date): Promise<void> {
  const updated = await db.user.update({
    where: { id: userId },
    data: { failedLoginCount: { increment: 1 } },
    select: { failedLoginCount: true },
  });
  if (updated.failedLoginCount >= MAX_FAILED_LOGINS) {
    await db.user.update({ where: { id: userId }, data: { failedLoginCount: 0, lockedUntil: lockUntil(now) } });
  }
}

export type AuthResult =
  | { ok: true; userId: string; membershipId: string | null; role: Role | null; isPlatformOwner: boolean }
  | { ok: false };

/**
 * Checks an email and password. Wrong password, unknown email, locked account and deactivated
 * account all return the same `{ ok: false }`, so the caller cannot tell them apart.
 */
export async function authenticate(email: string, password: string, now: Date = new Date()): Promise<AuthResult> {
  const user = await db.user.findUnique({
    where: { email },
    include: {
      memberships: { where: { isActive: true, society: { isActive: true } }, orderBy: { createdAt: "asc" } },
    },
  });

  const passwordOk = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user) return { ok: false };

  const locked = isLocked(user.lockedUntil, now);
  const membership = user.memberships[0];

  if (!passwordOk) {
    if (!locked) await recordFailure(user.id, now);
    return { ok: false };
  }
  if (locked || !user.isActive || (!membership && !user.isPlatformOwner)) return { ok: false };

  if (user.failedLoginCount > 0 || user.lockedUntil) {
    await db.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });
  }
  // MVP: first active membership. A society switcher can be added later for multi-society users.
  return {
    ok: true,
    userId: user.id,
    membershipId: membership?.id ?? null,
    role: membership?.role ?? null,
    isPlatformOwner: user.isPlatformOwner,
  };
}

/** Lets a signed-in user change their own password. Wrong current passwords count towards the lockout. */
export async function changePassword(
  ctx: { userId: string; societyId?: string | null },
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = await db.user.findUniqueOrThrow({ where: { id: ctx.userId }, select: { passwordHash: true } });

  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    await recordFailure(ctx.userId, new Date());
    throw new AppError("VALIDATION_ERROR", "Your current password is not correct.");
  }
  if (currentPassword === newPassword) {
    throw new AppError("VALIDATION_ERROR", "Choose a new password that is different from your current one.");
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: ctx.userId }, data: { passwordHash, failedLoginCount: 0, lockedUntil: null } });
    if (ctx.societyId) {
      await tx.auditLog.create({
        data: { societyId: ctx.societyId, actorUserId: ctx.userId, action: "PASSWORD_CHANGED", entityType: "User", entityId: ctx.userId, metadata: {} },
      });
    }
  });
}
