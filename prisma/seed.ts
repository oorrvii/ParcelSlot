/**
 * Synthetic demo data for Cedar Heights. LOCAL / DEMO USE ONLY.
 * Demo password for every account: Demo@12345
 * Delivery codes: sign in as the resident of an out-for-delivery parcel and open the parcel to see its code.
 */
import { PrismaClient, ParcelStatus, ParcelCategory, Role, BookingStatus, AssignmentStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { deriveOtpCode, hashOtp } from "../src/server/domain/otp";

const prisma = new PrismaClient();
const DEMO_PASSWORD = "Demo@12345";

const RESIDENT_NAMES = [
  "Aarav Mehta", "Diya Nair", "Rohan Iyer", "Ananya Rao", "Kabir Sethi", "Meera Joshi",
  "Vivaan Kapoor", "Isha Menon", "Arjun Pillai", "Saanvi Desai", "Reyansh Gupta", "Tara Bose",
  "Aditya Verma", "Nisha Kulkarni", "Dev Malhotra", "Pooja Shetty", "Karan Bhatt", "Riya Sharma",
  "Siddharth Rane", "Kavya Reddy", "Manav Chawla", "Lakshmi Varma", "Yash Agarwal", "Zoya Khan",
];

const CARRIERS = ["BlueKart Demo", "SwiftPost Demo", "Parcelwise Demo", "QuickDrop Demo", "India Post Demo"];
const CATEGORIES: ParcelCategory[] = ["SMALL_PACKAGE", "MEDIUM_PACKAGE", "DOCUMENT", "FRAGILE", "LARGE_PACKAGE", "GROCERY"];
const WINDOWS: Array<[string, string]> = [
  ["09:00", "11:00"],
  ["11:00", "13:00"],
  ["16:00", "18:00"],
  ["18:00", "20:00"],
];
const STATUS_CYCLE: ParcelStatus[] = [
  "RECEIVED_AT_DESK", "RECEIVED_AT_DESK", "RECEIVED_AT_DESK",
  "SCHEDULED", "SCHEDULED", "SCHEDULED",
  "ASSIGNED", "ASSIGNED",
  "OUT_FOR_DELIVERY",
  "DELIVERED", "DELIVERED", "DELIVERED",
  "FAILED",
  "ON_HOLD",
];

function dayStart(offset: number): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offset);
  return d;
}

function hoursAgo(h: number): Date {
  return new Date(Date.now() - h * 3600_000);
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed demo data in production.");
  }

  // Wipe in dependency order so the seed is repeatable.
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.deliveryOtp.deleteMany();
  await prisma.parcelEvent.deleteMany();
  await prisma.deliveryAssignment.deleteMany();
  await prisma.slotBooking.deleteMany();
  await prisma.parcel.deleteMany();
  await prisma.deliverySlot.deleteMany();
  await prisma.societyMembership.deleteMany();
  await prisma.flat.deleteMany();
  await prisma.building.deleteMany();
  await prisma.user.deleteMany();
  await prisma.society.deleteMany();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const society = await prisma.society.create({
    data: {
      name: "Cedar Heights",
      slug: "cedar-heights",
      timezone: "Asia/Kolkata",
      address: "Demo address, not a real location",
    },
  });
  const societyId = society.id;

  // Buildings and flats: A and B, floors 1-4, three flats per floor = 24 flats.
  const flats: Array<{ id: string; label: string }> = [];
  for (const bName of ["A", "B"]) {
    const building = await prisma.building.create({ data: { societyId, name: bName } });
    for (let floor = 1; floor <= 4; floor++) {
      for (let n = 1; n <= 3; n++) {
        const flatNumber = `${floor}0${n}`;
        const flat = await prisma.flat.create({
          data: { societyId, buildingId: building.id, flatNumber, floor },
        });
        flats.push({ id: flat.id, label: `${bName}-${flatNumber}` });
      }
    }
  }

  // Staff
  const mkUser = (name: string, email: string, phone: string) =>
    prisma.user.create({ data: { name, email, phone, passwordHash } });

  const admin = await mkUser("Neha Banerjee", "admin@cedarheights.demo", "9000000001");
  const receiving = await mkUser("Suresh Patil", "desk@cedarheights.demo", "9000000002");
  const runner1 = await mkUser("Imran Shaikh", "runner1@cedarheights.demo", "9000000003");
  const runner2 = await mkUser("Lata Yadav", "runner2@cedarheights.demo", "9000000004");

  const staffMemberships: Array<[string, Role]> = [
    [admin.id, "SOCIETY_ADMIN"],
    [receiving.id, "RECEIVING_STAFF"],
    [runner1.id, "RUNNER"],
    [runner2.id, "RUNNER"],
  ];
  for (const [userId, role] of staffMemberships) {
    await prisma.societyMembership.create({ data: { societyId, userId, role } });
  }

  // Residents: one per flat (24)
  const residents: Array<{ userId: string; membershipId: string; flatId: string }> = [];
  for (let i = 0; i < flats.length; i++) {
    const flat = flats[i]!;
    const name = RESIDENT_NAMES[i]!;
    const user = await mkUser(
      name,
      `resident${String(i + 1).padStart(2, "0")}@cedarheights.demo`,
      `98000000${String(i + 10)}`,
    );
    const membership = await prisma.societyMembership.create({
      data: { societyId, userId: user.id, flatId: flat.id, role: "RESIDENT" },
    });
    residents.push({ userId: user.id, membershipId: membership.id, flatId: flat.id });
  }

  // Slots: yesterday through +6 days, four windows each, capacity 8.
  for (let offset = -1; offset <= 6; offset++) {
    for (const [startTime, endTime] of WINDOWS) {
      await prisma.deliverySlot.create({
        data: { societyId, date: dayStart(offset), startTime, endTime, capacity: 8 },
      });
    }
  }
  const pastSlots = await prisma.deliverySlot.findMany({
    where: { societyId, date: dayStart(-1) },
    orderBy: { startTime: "asc" },
  });
  const futureSlots = await prisma.deliverySlot.findMany({
    where: { societyId, date: { gte: dayStart(0) } },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });
  const usage = new Map<string, number>();
  const pickSlot = (pool: typeof futureSlots, seed: number) => {
    for (let k = 0; k < pool.length; k++) {
      const slot = pool[(seed + k) % pool.length]!;
      const used = usage.get(slot.id) ?? 0;
      if (used < slot.capacity) {
        usage.set(slot.id, used + 1);
        return slot;
      }
    }
    throw new Error("No slot capacity left in seed pool");
  };

  // 30 parcels in varied states
  for (let i = 0; i < 30; i++) {
    const status = STATUS_CYCLE[i % STATUS_CYCLE.length]!;
    const resident = residents[(i * 5) % residents.length]!;
    const receivedAt = hoursAgo(2 + i * 3);
    const needsPastSlot = status === "DELIVERED" || status === "FAILED";
    const needsSlot = ["SCHEDULED", "ASSIGNED", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED"].includes(status);

    const slot = needsSlot
      ? pickSlot(needsPastSlot ? pastSlots : futureSlots.slice(0, 8), i)
      : null;
    const keepsSlot = slot !== null && status !== "FAILED";

    const parcel = await prisma.parcel.create({
      data: {
        societyId,
        residentMembershipId: resident.membershipId,
        flatId: resident.flatId,
        carrierName: CARRIERS[i % CARRIERS.length]!,
        trackingNumber: `TRK${100000 + i}`,
        category: CATEGORIES[i % CATEGORIES.length]!,
        description: i % 4 === 0 ? "Handle with care" : null,
        storageLocation: `Shelf ${String.fromCharCode(65 + (i % 4))}${(i % 6) + 1}`,
        status,
        receivedAt,
        receivedByUserId: receiving.id,
        currentSlotId: keepsSlot ? slot!.id : null,
      },
    });

    const events: Array<{ eventType: string; from: ParcelStatus | null; to: ParcelStatus; actor: string; offsetH: number }> = [
      { eventType: "PARCEL_RECEIVED", from: null, to: "RECEIVED_AT_DESK", actor: receiving.id, offsetH: 0 },
    ];

    if (slot) {
      await prisma.slotBooking.create({
        data: {
          societyId,
          parcelId: parcel.id,
          slotId: slot.id,
          bookedByUserId: resident.userId,
          status: status === "DELIVERED" ? BookingStatus.COMPLETED : status === "FAILED" ? BookingStatus.CANCELLED : BookingStatus.ACTIVE,
          cancelledAt: status === "FAILED" ? new Date() : null,
        },
      });
      events.push({ eventType: "SLOT_BOOKED", from: "RECEIVED_AT_DESK", to: "SCHEDULED", actor: resident.userId, offsetH: 1 });
    }

    if (["ASSIGNED", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED"].includes(status)) {
      const runnerId = i % 2 === 0 ? runner1.id : runner2.id;
      const aStatus: AssignmentStatus =
        status === "ASSIGNED" ? "ASSIGNED" : status === "OUT_FOR_DELIVERY" ? "IN_PROGRESS" : status === "DELIVERED" ? "COMPLETED" : "FAILED";
      await prisma.deliveryAssignment.create({
        data: {
          societyId,
          parcelId: parcel.id,
          runnerUserId: runnerId,
          assignedByUserId: admin.id,
          status: aStatus,
          startedAt: status === "ASSIGNED" ? null : new Date(),
          completedAt: status === "DELIVERED" || status === "FAILED" ? new Date() : null,
        },
      });
      events.push({ eventType: "RUNNER_ASSIGNED", from: "SCHEDULED", to: "ASSIGNED", actor: admin.id, offsetH: 2 });
      if (status !== "ASSIGNED") {
        events.push({ eventType: "DELIVERY_STARTED", from: "ASSIGNED", to: "OUT_FOR_DELIVERY", actor: runnerId, offsetH: 3 });
      }
      if (status === "DELIVERED") {
        events.push({ eventType: "DELIVERED", from: "OUT_FOR_DELIVERY", to: "DELIVERED", actor: runnerId, offsetH: 4 });
      }
      if (status === "FAILED") {
        events.push({ eventType: "DELIVERY_FAILED", from: "OUT_FOR_DELIVERY", to: "FAILED", actor: runnerId, offsetH: 4 });
      }
    }

    if (status === "ON_HOLD") {
      events.push({ eventType: "PLACED_ON_HOLD", from: "RECEIVED_AT_DESK", to: "ON_HOLD", actor: receiving.id, offsetH: 1 });
    }

    if (status === "OUT_FOR_DELIVERY") {
      const otpId = randomUUID();
      await prisma.deliveryOtp.create({
        data: { id: otpId, societyId, parcelId: parcel.id, codeHash: hashOtp(otpId, deriveOtpCode(otpId)), expiresAt: new Date(Date.now() + 6 * 3600_000) },
      });
    }

    for (const e of events) {
      await prisma.parcelEvent.create({
        data: {
          societyId,
          parcelId: parcel.id,
          actorUserId: e.actor,
          eventType: e.eventType,
          fromStatus: e.from,
          toStatus: e.to,
          createdAt: new Date(receivedAt.getTime() + e.offsetH * 3600_000),
        },
      });
    }

    await prisma.notification.create({
      data: {
        societyId,
        userId: resident.userId,
        parcelId: parcel.id,
        type: "PARCEL_RECEIVED",
        title: "Parcel received at the desk",
        body: `A ${CARRIERS[i % CARRIERS.length]} parcel has arrived for your flat.`,
        readAt: status === "RECEIVED_AT_DESK" ? null : new Date(),
      },
    });
  }

  console.log("Seed complete: Cedar Heights (synthetic demo data).");
  console.log(`Demo password for all accounts: ${DEMO_PASSWORD}`);
  console.log("Accounts: admin@cedarheights.demo, desk@cedarheights.demo, runner1@/runner2@cedarheights.demo, resident01@ to resident24@cedarheights.demo");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
