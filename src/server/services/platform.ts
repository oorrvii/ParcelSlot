import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { defaultWindowRows } from "@/server/domain/default-windows";
import { slugify } from "@/server/domain/slug";

const BCRYPT_COST = 10;
type Owner = { userId: string };

/** Every platform service re-checks the database: being platform owner is never taken from the caller. */
async function assertOwner(ctx: Owner): Promise<void> {
  const owner = await db.user.findFirst({ where: { id: ctx.userId, isActive: true, isPlatformOwner: true }, select: { id: true } });
  if (!owner) throw new AppError("FORBIDDEN");
}

// ---------------------------------------------------------------- reading (counts only, never people or parcels)

export type SocietyRow = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  createdAt: Date;
  flats: number;
  residents: number;
  team: number;
  parcels30d: number;
  adminEmail: string | null;
};

const DAY = 86_400_000;

async function countsFor(societyIds?: string[]) {
  const scope = societyIds ? { in: societyIds } : undefined;
  const since = new Date(Date.now() - 30 * DAY);
  const [flats, members, parcels, admins] = await Promise.all([
    db.flat.groupBy({ by: ["societyId"], where: scope ? { societyId: scope } : {}, _count: { _all: true } }),
    db.societyMembership.groupBy({ by: ["societyId", "role"], where: { isActive: true, ...(scope ? { societyId: scope } : {}) }, _count: { _all: true } }),
    db.parcel.groupBy({ by: ["societyId"], where: { receivedAt: { gte: since }, ...(scope ? { societyId: scope } : {}) }, _count: { _all: true } }),
    db.societyMembership.findMany({
      where: { role: "SOCIETY_ADMIN", ...(scope ? { societyId: scope } : {}) },
      orderBy: { createdAt: "asc" },
      select: { societyId: true, user: { select: { email: true } } },
    }),
  ]);
  return { flats, members, parcels, admins };
}

function toRow(
  s: { id: string; name: string; slug: string; isActive: boolean; createdAt: Date },
  c: Awaited<ReturnType<typeof countsFor>>,
): SocietyRow {
  const members = c.members.filter((m) => m.societyId === s.id);
  return {
    id: s.id,
    name: s.name,
    slug: s.slug,
    isActive: s.isActive,
    createdAt: s.createdAt,
    flats: c.flats.find((f) => f.societyId === s.id)?._count._all ?? 0,
    residents: members.find((m) => m.role === "RESIDENT")?._count._all ?? 0,
    team: members.filter((m) => m.role !== "RESIDENT").reduce((n, m) => n + m._count._all, 0),
    parcels30d: c.parcels.find((p) => p.societyId === s.id)?._count._all ?? 0,
    adminEmail: c.admins.find((a) => a.societyId === s.id)?.user.email ?? null,
  };
}

export async function listSocieties(ctx: Owner): Promise<SocietyRow[]> {
  await assertOwner(ctx);
  const [societies, counts] = await Promise.all([
    db.society.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, name: true, slug: true, isActive: true, createdAt: true } }),
    countsFor(),
  ]);
  return societies.map((s) => toRow(s, counts));
}

export type SocietyDetail = SocietyRow & {
  address: string | null;
  admins: Array<{ membershipId: string; name: string; email: string; isActive: boolean }>;
};

export async function getSocietyDetail(ctx: Owner, societyId: string): Promise<SocietyDetail> {
  await assertOwner(ctx);
  const society = await db.society.findUnique({
    where: { id: societyId },
    select: { id: true, name: true, slug: true, isActive: true, createdAt: true, address: true },
  });
  if (!society) throw new AppError("NOT_FOUND");
  const [counts, admins] = await Promise.all([
    countsFor([societyId]),
    db.societyMembership.findMany({
      where: { societyId, role: "SOCIETY_ADMIN" },
      orderBy: { createdAt: "asc" },
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);
  return {
    ...toRow(society, counts),
    address: society.address,
    admins: admins.map((a) => ({ membershipId: a.id, name: a.user.name, email: a.user.email, isActive: a.isActive })),
  };
}

// ---------------------------------------------------------------- creating

export async function createSociety(
  ctx: Owner,
  input: { name: string; address?: string | undefined; adminName: string; adminEmail: string; adminPassword: string; createWindows: boolean },
): Promise<{ societyId: string }> {
  await assertOwner(ctx);
  const passwordHash = await bcrypt.hash(input.adminPassword, BCRYPT_COST);
  const baseSlug = slugify(input.name) || "society";

  try {
    return await db.$transaction(
      async (tx) => {
        if (await tx.user.findUnique({ where: { email: input.adminEmail }, select: { id: true } })) {
          throw new AppError("VALIDATION_ERROR", "An account with this email already exists.");
        }

        let slug = baseSlug;
        for (let n = 2; await tx.society.findUnique({ where: { slug }, select: { id: true } }); n++) {
          if (n > 50) throw new AppError("VALIDATION_ERROR", "Please choose a more distinctive society name.");
          slug = `${baseSlug}-${n}`;
        }

        const society = await tx.society.create({ data: { name: input.name, slug, address: input.address ?? null } });
        const admin = await tx.user.create({ data: { name: input.adminName, email: input.adminEmail, passwordHash } });
        await tx.societyMembership.create({ data: { societyId: society.id, userId: admin.id, role: "SOCIETY_ADMIN" } });

        if (input.createWindows) {
          await tx.deliverySlot.createMany({ data: defaultWindowRows(society.id, society.defaultSlotCapacity), skipDuplicates: true });
        }
        await tx.auditLog.create({
          data: {
            societyId: society.id,
            actorUserId: ctx.userId,
            action: "SOCIETY_CREATED",
            entityType: "Society",
            entityId: society.id,
            metadata: { slug, defaultWindows: input.createWindows },
          },
        });
        return { societyId: society.id };
      },
      { timeout: 20_000, maxWait: 10_000 },
    );
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new AppError("VALIDATION_ERROR", "That name or email was just taken. Please try again.");
    }
    throw e;
  }
}

// ---------------------------------------------------------------- managing

export async function setSocietyActive(ctx: Owner, societyId: string, active: boolean): Promise<void> {
  await assertOwner(ctx);
  const society = await db.society.findUnique({ where: { id: societyId }, select: { id: true } });
  if (!society) throw new AppError("NOT_FOUND");

  await db.$transaction(async (tx) => {
    await tx.society.update({ where: { id: societyId }, data: { isActive: active } });
    await tx.auditLog.create({
      data: {
        societyId,
        actorUserId: ctx.userId,
        action: active ? "SOCIETY_ACTIVATED" : "SOCIETY_DEACTIVATED",
        entityType: "Society",
        entityId: societyId,
        metadata: {},
      },
    });
  });
}

export async function resetSocietyAdminPassword(ctx: Owner, membershipId: string, newPassword: string): Promise<void> {
  await assertOwner(ctx);
  if (newPassword.length < 8 || newPassword.length > 72) throw new AppError("VALIDATION_ERROR", "Use a password of 8 to 72 characters.");

  const membership = await db.societyMembership.findFirst({ where: { id: membershipId, role: "SOCIETY_ADMIN" } });
  if (!membership) throw new AppError("NOT_FOUND", "We could not find that admin.");

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: membership.userId }, data: { passwordHash, failedLoginCount: 0, lockedUntil: null } });
    await tx.auditLog.create({
      data: { societyId: membership.societyId, actorUserId: ctx.userId, action: "PASSWORD_RESET", entityType: "User", entityId: membership.userId, metadata: {} },
    });
  });
}
