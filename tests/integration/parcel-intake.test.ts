/**
 * Runs against your real (seeded) database. Run `npx prisma db seed` first.
 * Everything it creates is deleted afterwards (including a temporary "Society B").
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { AuthContext } from "@/lib/auth/types";
import {
  createParcel,
  getParcelDetail,
  placeOnHold,
  releaseFromHold,
  searchResidents,
  updateIntakeDetails,
} from "@/server/services/parcels";
import { ctxFor } from "../helpers/ctx";

const tag = Date.now();
const createdParcelIds: string[] = [];
const other: { societyId?: string; buildingId?: string; flatId?: string; userId?: string; membershipId?: string } = {};

let desk: AuthContext;
let admin: AuthContext;
let runner: AuthContext;
let resident3: AuthContext; // receives the test parcels
let resident4: AuthContext;
let outsiderMembershipId: string;

async function register(extra: Partial<Parameters<typeof createParcel>[1]> = {}) {
  const result = await createParcel(desk, {
    residentMembershipId: resident3.membershipId,
    carrierName: "Test Carrier",
    category: "SMALL_PACKAGE",
    ...extra,
  });
  createdParcelIds.push(result.parcelId);
  return result;
}

beforeAll(async () => {
  desk = await ctxFor("desk@cedarheights.demo", "RECEIVING_STAFF");
  admin = await ctxFor("admin@cedarheights.demo", "SOCIETY_ADMIN");
  runner = await ctxFor("runner1@cedarheights.demo", "RUNNER");
  resident3 = await ctxFor("resident03@cedarheights.demo", "RESIDENT");
  resident4 = await ctxFor("resident04@cedarheights.demo", "RESIDENT");

  const society = await db.society.create({ data: { name: "Test Society B", slug: `test-b-${tag}` } });
  other.societyId = society.id;
  const building = await db.building.create({ data: { societyId: society.id, name: "T" } });
  other.buildingId = building.id;
  const flat = await db.flat.create({ data: { societyId: society.id, buildingId: building.id, flatNumber: "001" } });
  other.flatId = flat.id;
  const user = await db.user.create({ data: { name: "Outsider", email: `outsider-${tag}@example.test`, passwordHash: "x" } });
  other.userId = user.id;
  const membership = await db.societyMembership.create({
    data: { societyId: society.id, userId: user.id, flatId: flat.id, role: "RESIDENT" },
  });
  other.membershipId = membership.id;
  outsiderMembershipId = membership.id;
});

afterAll(async () => {
  if (createdParcelIds.length) {
    await db.notification.deleteMany({ where: { parcelId: { in: createdParcelIds } } });
    await db.parcelEvent.deleteMany({ where: { parcelId: { in: createdParcelIds } } });
    await db.auditLog.deleteMany({ where: { entityId: { in: createdParcelIds } } });
    await db.parcel.deleteMany({ where: { id: { in: createdParcelIds } } });
  }
  if (other.membershipId) await db.societyMembership.delete({ where: { id: other.membershipId } });
  if (other.flatId) await db.flat.delete({ where: { id: other.flatId } });
  if (other.buildingId) await db.building.delete({ where: { id: other.buildingId } });
  if (other.userId) await db.user.delete({ where: { id: other.userId } });
  if (other.societyId) await db.society.delete({ where: { id: other.societyId } });
  await db.$disconnect();
});

describe("resident search", () => {
  it("finds residents by flat label and returns no contact details", async () => {
    const results = await searchResidents(desk, "A-101");
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((r) => r.flatLabel === "A-101")).toBe(true);
    expect(Object.keys(results[0]!).sort()).toEqual(["flatLabel", "membershipId", "name"]);
  });

  it("is limited to receiving staff", async () => {
    await expect(searchResidents(resident3, "A")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(searchResidents(runner, "A")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("never returns residents of another society", async () => {
    const results = await searchResidents(desk, "Outsider");
    expect(results).toEqual([]);
  });
});

describe("parcel intake", () => {
  it("registers a parcel, writes an event and audit record, and notifies the resident", async () => {
    const tracking = `TST${tag}A`;
    const { parcelId, flatLabel } = await register({ trackingNumber: tracking, storageLocation: "Shelf Z9" });

    const parcel = await db.parcel.findUniqueOrThrow({ where: { id: parcelId } });
    expect(parcel.status).toBe("RECEIVED_AT_DESK");
    expect(parcel.societyId).toBe(desk.societyId);
    expect(parcel.residentMembershipId).toBe(resident3.membershipId);
    expect(parcel.flatId).toBe(resident3.flatId);
    expect(parcel.receivedByUserId).toBe(desk.userId);
    expect(parcel.trackingNumber).toBe(tracking);
    expect(flatLabel).toMatch(/^[AB]-\d{3}$/);

    const events = await db.parcelEvent.findMany({ where: { parcelId } });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ eventType: "PARCEL_RECEIVED", fromStatus: null, toStatus: "RECEIVED_AT_DESK", actorUserId: desk.userId });

    const note = await db.notification.findFirst({ where: { parcelId, userId: resident3.userId } });
    expect(note).not.toBeNull();
    expect(note?.readAt).toBeNull();

    const audit = await db.auditLog.findFirst({ where: { entityId: parcelId, action: "PARCEL_INTAKE" } });
    expect(audit?.actorUserId).toBe(desk.userId);
  });

  it("only receiving staff can register parcels", async () => {
    const input = { residentMembershipId: resident3.membershipId, carrierName: "X", category: "OTHER" as const };
    await expect(createParcel(resident4, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(createParcel(runner, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(createParcel(admin, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects a resident from another society", async () => {
    await expect(
      createParcel(desk, { residentMembershipId: outsiderMembershipId, carrierName: "X", category: "OTHER" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("rejects a duplicate tracking number within the society", async () => {
    const tracking = `TST${tag}B`;
    await register({ trackingNumber: tracking });
    await expect(
      createParcel(desk, { residentMembershipId: resident4.membershipId, carrierName: "X", category: "OTHER", trackingNumber: tracking }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});

describe("hold and release", () => {
  it("places a parcel on hold and releases it, recording each step", async () => {
    const { parcelId } = await register();

    await placeOnHold(desk, parcelId, "Box is damaged");
    expect((await db.parcel.findUniqueOrThrow({ where: { id: parcelId } })).status).toBe("ON_HOLD");

    await releaseFromHold(desk, parcelId);
    expect((await db.parcel.findUniqueOrThrow({ where: { id: parcelId } })).status).toBe("RECEIVED_AT_DESK");

    const events = await db.parcelEvent.findMany({ where: { parcelId }, orderBy: { createdAt: "asc" } });
    expect(events.map((e) => e.eventType)).toEqual(["PARCEL_RECEIVED", "PLACED_ON_HOLD", "RELEASED_FROM_HOLD"]);
    expect(events[1]?.note).toBe("Box is damaged");
  });

  it("refuses an invalid transition without changing anything", async () => {
    const scheduled = await db.parcel.findFirstOrThrow({ where: { societyId: desk.societyId, status: "SCHEDULED" } });
    const before = await db.parcelEvent.count({ where: { parcelId: scheduled.id } });
    await expect(placeOnHold(desk, scheduled.id)).rejects.toMatchObject({ code: "INVALID_STATUS_TRANSITION" });
    expect((await db.parcel.findUniqueOrThrow({ where: { id: scheduled.id } })).status).toBe("SCHEDULED");
    expect(await db.parcelEvent.count({ where: { parcelId: scheduled.id } })).toBe(before);
  });

  it("does not let residents or runners hold parcels", async () => {
    const { parcelId } = await register();
    await expect(placeOnHold(resident3, parcelId)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(placeOnHold(runner, parcelId)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("intake details and parcel detail privacy", () => {
  it("updates storage spot and note and records an event", async () => {
    const { parcelId } = await register({ storageLocation: "Old spot" });
    await updateIntakeDetails(desk, parcelId, { storageLocation: "Shelf C3", description: "Handle with care" });
    const parcel = await db.parcel.findUniqueOrThrow({ where: { id: parcelId } });
    expect(parcel.storageLocation).toBe("Shelf C3");
    expect(parcel.description).toBe("Handle with care");
    const last = await db.parcelEvent.findFirstOrThrow({ where: { parcelId }, orderBy: { createdAt: "desc" } });
    expect(last.eventType).toBe("INTAKE_DETAILS_UPDATED");
  });

  it("refuses to edit a delivered parcel", async () => {
    const delivered = await db.parcel.findFirstOrThrow({ where: { societyId: desk.societyId, status: "DELIVERED" } });
    await expect(updateIntakeDetails(desk, delivered.id, { storageLocation: "x" })).rejects.toMatchObject({ code: "PARCEL_NOT_ELIGIBLE" });
  });

  it("shows residents their own parcel without staff-only information", async () => {
    const { parcelId } = await register({ storageLocation: "Shelf Q1" });
    const view = await getParcelDetail(resident3, parcelId);
    expect(view.staffView).toBe(false);
    expect(view.residentName).toBeNull();
    expect(view.storageLocation).toBeNull();
    expect(view.receivedByName).toBeNull();
    expect(view.events.every((e) => e.actorName === null)).toBe(true);
  });

  it("shows staff the full detail", async () => {
    const { parcelId } = await register({ storageLocation: "Shelf Q2" });
    const view = await getParcelDetail(desk, parcelId);
    expect(view.staffView).toBe(true);
    expect(view.storageLocation).toBe("Shelf Q2");
    expect(view.receivedByName).toBe(desk.userName);
    expect(view.events[0]?.actorName).toBe(desk.userName);
  });

  it("hides one resident's parcel from another resident", async () => {
    const { parcelId } = await register();
    await expect(getParcelDetail(resident4, parcelId)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
