/**
 * Runs against your real (seeded) database. Run `npx prisma db seed` first.
 * Creates a temporary second society ("Society B") and deletes it afterwards.
 */
import type { Role } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { AuthContext } from "@/lib/auth/types";
import { getParcelForContext, listParcelsForContext } from "@/server/policies/parcel-access";

async function ctxFor(email: string, role: Role): Promise<AuthContext> {
  const m = await db.societyMembership.findFirstOrThrow({
    where: { user: { email }, role },
    include: { user: true, society: true },
  });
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

const tag = Date.now();
const ids: {
  societyId?: string;
  buildingId?: string;
  flatId?: string;
  userId?: string;
  membershipId?: string;
  parcelId?: string;
} = {};

let resident1: AuthContext;
let resident2: AuthContext;
let desk: AuthContext;
let admin: AuthContext;
let runner1: AuthContext;
let runner2: AuthContext;

beforeAll(async () => {
  resident1 = await ctxFor("resident01@cedarheights.demo", "RESIDENT");
  resident2 = await ctxFor("resident02@cedarheights.demo", "RESIDENT");
  desk = await ctxFor("desk@cedarheights.demo", "RECEIVING_STAFF");
  admin = await ctxFor("admin@cedarheights.demo", "SOCIETY_ADMIN");
  runner1 = await ctxFor("runner1@cedarheights.demo", "RUNNER");
  runner2 = await ctxFor("runner2@cedarheights.demo", "RUNNER");

  const society = await db.society.create({ data: { name: "Test Society B", slug: `test-b-${tag}` } });
  ids.societyId = society.id;
  const building = await db.building.create({ data: { societyId: society.id, name: "T" } });
  ids.buildingId = building.id;
  const flat = await db.flat.create({
    data: { societyId: society.id, buildingId: building.id, flatNumber: "001" },
  });
  ids.flatId = flat.id;
  const user = await db.user.create({
    data: { name: "Test Resident B", email: `test-b-${tag}@example.test`, passwordHash: "x" },
  });
  ids.userId = user.id;
  const membership = await db.societyMembership.create({
    data: { societyId: society.id, userId: user.id, flatId: flat.id, role: "RESIDENT" },
  });
  ids.membershipId = membership.id;
  const parcel = await db.parcel.create({
    data: {
      societyId: society.id,
      residentMembershipId: membership.id,
      flatId: flat.id,
      carrierName: "Test Carrier",
      receivedByUserId: user.id,
    },
  });
  ids.parcelId = parcel.id;
});

afterAll(async () => {
  if (ids.parcelId) await db.parcel.delete({ where: { id: ids.parcelId } });
  if (ids.membershipId) await db.societyMembership.delete({ where: { id: ids.membershipId } });
  if (ids.flatId) await db.flat.delete({ where: { id: ids.flatId } });
  if (ids.buildingId) await db.building.delete({ where: { id: ids.buildingId } });
  if (ids.userId) await db.user.delete({ where: { id: ids.userId } });
  if (ids.societyId) await db.society.delete({ where: { id: ids.societyId } });
  await db.$disconnect();
});

describe("resident isolation", () => {
  it("can read their own parcel", async () => {
    const own = await db.parcel.findFirstOrThrow({ where: { residentMembershipId: resident1.membershipId } });
    const parcel = await getParcelForContext(resident1, own.id);
    expect(parcel.id).toBe(own.id);
  });

  it("cannot read another resident's parcel in the same society", async () => {
    const theirs = await db.parcel.findFirstOrThrow({ where: { residentMembershipId: resident2.membershipId } });
    await expect(getParcelForContext(resident1, theirs.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("only lists their own parcels", async () => {
    const list = await listParcelsForContext(resident1);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((p) => p.residentMembershipId === resident1.membershipId)).toBe(true);
  });

  it("cannot read a parcel from another society", async () => {
    await expect(getParcelForContext(resident1, ids.parcelId!)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("staff and admin isolation", () => {
  it("receiving staff can read any parcel in their own society", async () => {
    const any = await db.parcel.findFirstOrThrow({ where: { societyId: desk.societyId } });
    expect((await getParcelForContext(desk, any.id)).id).toBe(any.id);
  });

  it("admin of Society A cannot read Society B's parcel", async () => {
    await expect(getParcelForContext(admin, ids.parcelId!)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("society-wide listings never include another society's parcels", async () => {
    const list = await listParcelsForContext(admin, { take: 200 });
    expect(list.every((p) => p.societyId === admin.societyId)).toBe(true);
    expect(list.some((p) => p.id === ids.parcelId)).toBe(false);
  });
});

describe("runner isolation", () => {
  it("can read a parcel assigned to them", async () => {
    const a = await db.deliveryAssignment.findFirstOrThrow({ where: { runnerUserId: runner1.userId } });
    expect((await getParcelForContext(runner1, a.parcelId)).id).toBe(a.parcelId);
  });

  it("cannot read a parcel assigned only to another runner", async () => {
    const a = await db.deliveryAssignment.findFirstOrThrow({ where: { runnerUserId: runner2.userId } });
    await expect(getParcelForContext(runner1, a.parcelId)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("cannot read an unassigned parcel", async () => {
    const unassigned = await db.parcel.findFirstOrThrow({
      where: { societyId: runner1.societyId, assignments: { none: {} } },
    });
    await expect(getParcelForContext(runner1, unassigned.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("only lists their own assigned parcels", async () => {
    const list = await listParcelsForContext(runner1);
    const mine = await db.deliveryAssignment.findMany({ where: { runnerUserId: runner1.userId } });
    const mineIds = new Set(mine.map((a) => a.parcelId));
    expect(list.every((p) => mineIds.has(p.id))).toBe(true);
  });
});
