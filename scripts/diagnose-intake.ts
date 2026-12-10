/**
 * Read-only diagnostic. Prints what is actually stored in the database.
 * Run from the project folder:  npx tsx scripts/diagnose-intake.ts
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const code = (id: string) => `PS-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;

async function main() {
  const dbNow = await db.$queryRaw<Array<{ now: Date }>>`SELECT now() AS now`;
  console.log("App clock now :", new Date().toISOString());
  console.log("Database now  :", dbNow[0]?.now.toISOString());
  console.log("Total parcels :", await db.parcel.count());

  const parcels = await db.parcel.findMany({
    orderBy: { createdAt: "desc" },
    take: 6,
    include: {
      residentMembership: { include: { user: { select: { name: true, email: true } } } },
      receivedBy: { select: { email: true } },
    },
  });
  console.log("\nLatest 6 parcels (newest created first):");
  console.table(
    parcels.map((p) => ({
      code: code(p.id),
      carrier: p.carrierName,
      tracking: p.trackingNumber ?? "",
      status: p.status,
      receivedAt: p.receivedAt.toISOString(),
      createdAt: p.createdAt.toISOString(),
      resident: p.residentMembership.user.email,
      receivedBy: p.receivedBy.email,
    })),
  );

  const topByReceived = await db.parcel.findMany({ orderBy: { receivedAt: "desc" }, take: 5, select: { id: true, receivedAt: true } });
  console.log("Top 5 by receivedAt (what 'Recently registered' shows):");
  console.table(topByReceived.map((p) => ({ code: code(p.id), receivedAt: p.receivedAt.toISOString() })));

  const notes = await db.notification.findMany({
    orderBy: { createdAt: "desc" },
    take: 6,
    include: { user: { select: { email: true } } },
  });
  console.log("Latest 6 notifications:");
  console.table(
    notes.map((n) => ({
      createdAt: n.createdAt.toISOString(),
      forUser: n.user.email,
      title: n.title,
      parcel: n.parcelId ? code(n.parcelId) : "",
      read: n.readAt ? "yes" : "no",
    })),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());