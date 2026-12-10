import { expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

export const db = new PrismaClient();
export const PASSWORD = "Demo@12345";

/** Every parcel created by a test run carries this prefix in its carrier name, so it can be cleaned up. */
export const RUN_TAG = `E2E-${Date.now()}`;

export const code = (parcelId: string) => `PS-${parcelId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;

export async function loginWith(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/(resident|receiving|runner|admin|platform)(\/|$|\?)/);
}

export async function login(page: Page, email: string): Promise<void> {
  await loginWith(page, email, PASSWORD);
}

/** As receiving staff: register a parcel for the resident of flat A-101. Returns the new parcel's id. */
export async function registerParcel(page: Page, carrier: string): Promise<string> {
  await page.goto("/receiving");
  await page.getByLabel("Resident or flat").fill("A-101");
  await page.getByRole("listbox").getByRole("option").first().click();
  await page.getByLabel("Carrier", { exact: true }).fill(carrier);
  await page.getByRole("button", { name: "Register parcel" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Parcel registered" })).toBeVisible();
  const parcel = await db.parcel.findFirstOrThrow({ where: { carrierName: carrier } });
  return parcel.id;
}

/** As the resident: open the schedule page and book the first window that is open. */
export async function bookFirstOpenWindow(page: Page, parcelId: string): Promise<void> {
  await page.goto(`/resident/parcels/${parcelId}/schedule`);
  const dates = page.getByRole("group", { name: "Delivery dates" }).getByRole("button");
  const dayCount = await dates.count();
  expect(dayCount).toBeGreaterThan(0);

  for (let i = 0; i < dayCount; i++) {
    await dates.nth(i).click();
    await page.locator('ul[aria-label^="Delivery windows"] button').first().waitFor();
    const open = page.locator('ul[aria-label^="Delivery windows"] button:not([disabled])');
    if ((await open.count()) > 0) {
      await open.first().click();
      await page.getByRole("button", { name: /Confirm (delivery|new) time/ }).click();
      await page.waitForURL(new RegExp(`/resident/parcels/${parcelId}\\?notice=`));
      return;
    }
  }
  throw new Error("No open delivery window found. Run `npm run slots:ensure` first.");
}

/** As admin: assign the parcel to runner1 using the schedule board. */
export async function assignToRunner1(page: Page, parcelId: string): Promise<void> {
  const parcel = await db.parcel.findUniqueOrThrow({ where: { id: parcelId }, include: { currentSlot: true } });
  const dateKey = parcel.currentSlot!.date.toISOString().slice(0, 10);
  const runner = await db.user.findUniqueOrThrow({ where: { email: "runner1@cedarheights.demo" } });

  await page.goto(`/admin/schedule?date=${dateKey}`);
  await page.getByRole("checkbox", { name: `Select parcel ${code(parcelId)}` }).check();
  await page.getByLabel("Runner").selectOption(runner.id);
  await page.getByRole("button", { name: /^Assign/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "assigned to" })).toBeVisible();
}

/** As runner1: start the delivery for this parcel. Returns the assignment id. */
export async function startAsRunner(page: Page, parcelId: string): Promise<string> {
  const assignment = await db.deliveryAssignment.findFirstOrThrow({ where: { parcelId, status: "ASSIGNED" } });
  await page.goto(`/runner/tasks/${assignment.id}`);
  await page.getByRole("button", { name: "Start delivery" }).click();
  await expect(page.getByRole("button", { name: "Complete delivery" })).toBeVisible();
  return assignment.id;
}

export async function cleanupParcels(prefix: string): Promise<void> {
  const parcels = await db.parcel.findMany({ where: { carrierName: { startsWith: prefix } }, select: { id: true } });
  const ids = parcels.map((p) => p.id);
  if (ids.length === 0) return;
  await db.deliveryOtp.deleteMany({ where: { parcelId: { in: ids } } });
  await db.notification.deleteMany({ where: { parcelId: { in: ids } } });
  await db.parcelEvent.deleteMany({ where: { parcelId: { in: ids } } });
  await db.auditLog.deleteMany({ where: { entityId: { in: ids } } });
  await db.deliveryAssignment.deleteMany({ where: { parcelId: { in: ids } } });
  await db.slotBooking.deleteMany({ where: { parcelId: { in: ids } } });
  await db.parcel.deleteMany({ where: { id: { in: ids } } });
}
