import { db } from "@/lib/db";
import type { AuthContext } from "@/lib/auth/types";
import { assertCan } from "@/lib/permissions";

export type SocietySettings = { name: string; address: string | null; bookingCutoffMinutes: number; defaultSlotCapacity: number };

export async function getSocietySettings(ctx: AuthContext): Promise<SocietySettings> {
  assertCan(ctx.role, "society:manage");
  return db.society.findUniqueOrThrow({
    where: { id: ctx.societyId },
    select: { name: true, address: true, bookingCutoffMinutes: true, defaultSlotCapacity: true },
  });
}

export async function updateSocietySettings(
  ctx: AuthContext,
  input: { name: string; address?: string | undefined; bookingCutoffMinutes: number; defaultSlotCapacity: number },
): Promise<void> {
  assertCan(ctx.role, "society:manage");
  await db.$transaction(async (tx) => {
    const before = await tx.society.findUniqueOrThrow({
      where: { id: ctx.societyId },
      select: { name: true, address: true, bookingCutoffMinutes: true, defaultSlotCapacity: true },
    });
    await tx.society.update({
      where: { id: ctx.societyId },
      data: {
        name: input.name,
        address: input.address ?? null,
        bookingCutoffMinutes: input.bookingCutoffMinutes,
        defaultSlotCapacity: input.defaultSlotCapacity,
      },
    });
    await tx.auditLog.create({
      data: {
        societyId: ctx.societyId,
        actorUserId: ctx.userId,
        action: "SETTINGS_UPDATED",
        entityType: "Society",
        entityId: ctx.societyId,
        metadata: {
          before: { cutoff: before.bookingCutoffMinutes, capacity: before.defaultSlotCapacity, renamed: before.name !== input.name },
          after: { cutoff: input.bookingCutoffMinutes, capacity: input.defaultSlotCapacity },
        },
      },
    });
  });
}

// ---------------------------------------------------------------- audit log

export type AuditRow = {
  id: string;
  createdAt: Date;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  detail: string;
};
export type AuditPage = { rows: AuditRow[]; page: number; hasNext: boolean };

const PAGE_SIZE = 50;

function summarise(metadata: unknown): string {
  if (!metadata || typeof metadata !== "object") return "";
  const text = JSON.stringify(metadata);
  return text === "{}" ? "" : text.length > 140 ? `${text.slice(0, 137)}…` : text;
}

export async function listAuditLog(ctx: AuthContext, opts: { action?: string | undefined; page?: number | undefined } = {}): Promise<AuditPage> {
  assertCan(ctx.role, "society:manage");
  const page = Math.max(1, Math.floor(opts.page ?? 1));
  const rows = await db.auditLog.findMany({
    where: { societyId: ctx.societyId, ...(opts.action ? { action: opts.action } : {}) },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
    include: { actor: { select: { name: true } } },
  });
  return {
    page,
    hasNext: rows.length > PAGE_SIZE,
    rows: rows.slice(0, PAGE_SIZE).map((r) => ({
      id: r.id,
      createdAt: r.createdAt,
      actorName: r.actor.name,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      detail: summarise(r.metadata),
    })),
  };
}
