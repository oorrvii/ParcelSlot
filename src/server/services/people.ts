import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { AuthContext } from "@/lib/auth/types";
import { formatFlatLabel } from "@/lib/format";
import { assertCan } from "@/lib/permissions";

const BCRYPT_COST = 10;

export type PersonRow = {
  membershipId: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  flatLabel: string | null;
  isActive: boolean;
};

const personInclude = {
  user: { select: { name: true, email: true, phone: true } },
  flat: { include: { building: true } },
} satisfies Prisma.SocietyMembershipInclude;

type MembershipWithPerson = Prisma.SocietyMembershipGetPayload<{ include: typeof personInclude }>;

function toRow(m: MembershipWithPerson): PersonRow {
  return {
    membershipId: m.id,
    name: m.user.name,
    email: m.user.email,
    phone: m.user.phone,
    role: m.role,
    flatLabel: m.flat ? formatFlatLabel(m.flat.building.name, m.flat.flatNumber) : null,
    isActive: m.isActive,
  };
}

// ---------------------------------------------------------------- reading

export async function listResidents(ctx: AuthContext, q?: string): Promise<PersonRow[]> {
  assertCan(ctx.role, "society:manage");
  const text = q?.trim().slice(0, 60);
  const rows = await db.societyMembership.findMany({
    where: {
      societyId: ctx.societyId,
      role: "RESIDENT",
      ...(text
        ? {
            OR: [
              { user: { name: { contains: text, mode: "insensitive" as const } } },
              { user: { email: { contains: text, mode: "insensitive" as const } } },
              { flat: { flatNumber: { contains: text } } },
            ],
          }
        : {}),
    },
    include: personInclude,
    orderBy: [{ flat: { building: { name: "asc" } } }, { flat: { flatNumber: "asc" } }],
    take: 300,
  });
  return rows.map(toRow);
}

export async function listTeam(ctx: AuthContext): Promise<PersonRow[]> {
  assertCan(ctx.role, "society:manage");
  const rows = await db.societyMembership.findMany({
    where: { societyId: ctx.societyId, role: { not: "RESIDENT" } },
    include: personInclude,
    orderBy: [{ role: "asc" }, { user: { name: "asc" } }],
  });
  return rows.map(toRow);
}

export type BuildingSummary = { name: string; flats: number; residents: number };

export async function getBuildingSummaries(ctx: AuthContext): Promise<BuildingSummary[]> {
  assertCan(ctx.role, "society:manage");
  const [buildings, residents] = await Promise.all([
    db.building.findMany({ where: { societyId: ctx.societyId }, include: { _count: { select: { flats: true } } }, orderBy: { name: "asc" } }),
    db.societyMembership.findMany({
      where: { societyId: ctx.societyId, role: "RESIDENT", isActive: true },
      select: { flat: { select: { buildingId: true } } },
    }),
  ]);
  const perBuilding = new Map<string, number>();
  for (const r of residents) if (r.flat) perBuilding.set(r.flat.buildingId, (perBuilding.get(r.flat.buildingId) ?? 0) + 1);
  return buildings.map((b) => ({ name: b.name, flats: b._count.flats, residents: perBuilding.get(b.id) ?? 0 }));
}

// ---------------------------------------------------------------- adding people

const DUPLICATE_EMAIL = "An account with this email already exists.";

type NewPerson = { name: string; email: string; phone?: string | undefined; password: string };

export async function addResident(
  ctx: AuthContext,
  input: NewPerson & { building: string; flatNumber: string },
): Promise<{ membershipId: string }> {
  assertCan(ctx.role, "society:manage");
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  try {
    return await db.$transaction(async (tx) => {
      if (await tx.user.findUnique({ where: { email: input.email }, select: { id: true } })) {
        throw new AppError("VALIDATION_ERROR", DUPLICATE_EMAIL);
      }

      let building = await tx.building.findFirst({
        where: { societyId: ctx.societyId, name: { equals: input.building, mode: "insensitive" } },
      });
      if (!building) building = await tx.building.create({ data: { societyId: ctx.societyId, name: input.building } });

      let flat = await tx.flat.findFirst({ where: { societyId: ctx.societyId, buildingId: building.id, flatNumber: input.flatNumber } });
      if (!flat) {
        flat = await tx.flat.create({ data: { societyId: ctx.societyId, buildingId: building.id, flatNumber: input.flatNumber } });
      }

      const user = await tx.user.create({ data: { name: input.name, email: input.email, phone: input.phone ?? null, passwordHash } });
      const membership = await tx.societyMembership.create({
        data: { societyId: ctx.societyId, userId: user.id, flatId: flat.id, role: "RESIDENT" },
      });
      await tx.auditLog.create({
        data: {
          societyId: ctx.societyId,
          actorUserId: ctx.userId,
          action: "RESIDENT_ADDED",
          entityType: "SocietyMembership",
          entityId: membership.id,
          metadata: { flat: formatFlatLabel(building.name, flat.flatNumber) },
        },
      });
      return { membershipId: membership.id };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new AppError("VALIDATION_ERROR", "That email, building or flat was just created by someone else. Please check and try again.");
    }
    throw e;
  }
}

export async function addTeamMember(
  ctx: AuthContext,
  input: NewPerson & { role: "RECEIVING_STAFF" | "RUNNER" },
): Promise<{ membershipId: string }> {
  assertCan(ctx.role, "society:manage");
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  try {
    return await db.$transaction(async (tx) => {
      if (await tx.user.findUnique({ where: { email: input.email }, select: { id: true } })) {
        throw new AppError("VALIDATION_ERROR", DUPLICATE_EMAIL);
      }
      const user = await tx.user.create({ data: { name: input.name, email: input.email, phone: input.phone ?? null, passwordHash } });
      const membership = await tx.societyMembership.create({ data: { societyId: ctx.societyId, userId: user.id, role: input.role } });
      await tx.auditLog.create({
        data: {
          societyId: ctx.societyId,
          actorUserId: ctx.userId,
          action: "TEAM_MEMBER_ADDED",
          entityType: "SocietyMembership",
          entityId: membership.id,
          metadata: { role: input.role },
        },
      });
      return { membershipId: membership.id };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new AppError("VALIDATION_ERROR", DUPLICATE_EMAIL);
    throw e;
  }
}

// ---------------------------------------------------------------- activate / deactivate

/** Deactivating takes effect immediately: the person is signed out on their next request. */
export async function setMembershipActive(ctx: AuthContext, membershipId: string, active: boolean): Promise<void> {
  assertCan(ctx.role, "society:manage");

  const membership = await db.societyMembership.findFirst({ where: { id: membershipId, societyId: ctx.societyId } });
  if (!membership) throw new AppError("NOT_FOUND");
  if (membership.role === "SOCIETY_ADMIN" || membership.userId === ctx.userId) {
    throw new AppError("FORBIDDEN", "Admin accounts cannot be changed here.");
  }

  if (!active && membership.role === "RUNNER") {
    const open = await db.deliveryAssignment.count({
      where: { societyId: ctx.societyId, runnerUserId: membership.userId, status: { in: ["ASSIGNED", "IN_PROGRESS"] } },
    });
    if (open > 0) {
      throw new AppError("VALIDATION_ERROR", `This runner still has ${open} open ${open === 1 ? "delivery" : "deliveries"}. Reassign them on the Schedule page first.`);
    }
  }

  await db.$transaction(async (tx) => {
    await tx.societyMembership.update({ where: { id: membership.id }, data: { isActive: active } });
    await tx.auditLog.create({
      data: {
        societyId: ctx.societyId,
        actorUserId: ctx.userId,
        action: active ? "MEMBER_ACTIVATED" : "MEMBER_DEACTIVATED",
        entityType: "SocietyMembership",
        entityId: membership.id,
        metadata: { role: membership.role },
      },
    });
  });
}

// ---------------------------------------------------------------- password reset (by the society admin)

export async function resetPassword(ctx: AuthContext, membershipId: string, newPassword: string): Promise<void> {
  assertCan(ctx.role, "society:manage");
  if (newPassword.length < 8 || newPassword.length > 72) {
    throw new AppError("VALIDATION_ERROR", "Use a password of 8 to 72 characters.");
  }

  const membership = await db.societyMembership.findFirst({ where: { id: membershipId, societyId: ctx.societyId } });
  if (!membership) throw new AppError("NOT_FOUND");
  if (membership.role === "SOCIETY_ADMIN") throw new AppError("FORBIDDEN", "Admin passwords cannot be reset here.");

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: membership.userId }, data: { passwordHash, failedLoginCount: 0, lockedUntil: null } });
    await tx.auditLog.create({
      data: { societyId: ctx.societyId, actorUserId: ctx.userId, action: "PASSWORD_RESET", entityType: "User", entityId: membership.userId, metadata: {} },
    });
  });
}
