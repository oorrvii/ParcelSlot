/**
 * Adds delivery windows for the next 14 days (India date) for every active society.
 * Safe to run repeatedly: existing windows are left untouched.
 *   npm run slots:ensure
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const WINDOWS: Array<[string, string]> = [
  ["09:00", "11:00"],
  ["11:00", "13:00"],
  ["16:00", "18:00"],
  ["18:00", "20:00"],
];
const DAYS = 14;
const CAPACITY = 8;

function todayIST(): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return new Date(`${ymd}T00:00:00Z`);
}

async function main() {
  const societies = await db.society.findMany({ where: { isActive: true }, select: { id: true, name: true } });
  const start = todayIST();
  for (const society of societies) {
    const data = [];
    for (let d = 0; d < DAYS; d++) {
      const date = new Date(start.getTime() + d * 86_400_000);
      for (const [startTime, endTime] of WINDOWS) {
        data.push({ societyId: society.id, date, startTime, endTime, capacity: CAPACITY });
      }
    }
    const result = await db.deliverySlot.createMany({ data, skipDuplicates: true });
    console.log(`${society.name}: ${result.count} new delivery windows (of ${data.length} checked).`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
