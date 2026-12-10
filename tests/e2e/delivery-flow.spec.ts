import { expect, test } from "@playwright/test";
import {
  RUN_TAG,
  assignToRunner1,
  bookFirstOpenWindow,
  cleanupParcels,
  db,
  login,
  registerParcel,
  startAsRunner,
} from "./helpers";

test.afterAll(async () => {
  await cleanupParcels(RUN_TAG);
  await db.$disconnect();
});

test("intake -> resident notified -> schedule -> assign -> runner starts -> code completes delivery", async ({ browser }) => {
  const carrier = `${RUN_TAG}-happy`;
  const desk = await (await browser.newContext()).newPage();
  const resident = await (await browser.newContext()).newPage();
  const admin = await (await browser.newContext()).newPage();
  const runner = await (await browser.newContext()).newPage();

  // 1. Receiving desk registers a parcel for flat A-101
  await login(desk, "desk@cedarheights.demo");
  const parcelId = await registerParcel(desk, carrier);

  // 2. The resident has a notification and books a delivery window
  await login(resident, "resident01@cedarheights.demo");
  await resident.goto("/resident/notifications");
  await expect(resident.getByText("Parcel received at the desk").first()).toBeVisible();
  await bookFirstOpenWindow(resident, parcelId);
  await expect(resident.getByRole("status").first()).toContainText("Delivery time confirmed");

  // 3. Admin assigns a runner
  await login(admin, "admin@cedarheights.demo");
  await assignToRunner1(admin, parcelId);

  // 4. Runner starts the delivery; the resident now sees a 6-digit code
  await login(runner, "runner1@cedarheights.demo");
  const assignmentId = await startAsRunner(runner, parcelId);
  await resident.goto(`/resident/parcels/${parcelId}`);
  const deliveryCode = (await resident.locator('[aria-label^="Code "]').innerText()).trim();
  expect(deliveryCode).toMatch(/^\d{6}$/);

  // 5. A wrong code is refused; the right one completes the delivery
  await runner.goto(`/runner/tasks/${assignmentId}`);
  const wrong = deliveryCode === "000000" ? "111111" : "000000";
  await runner.getByLabel("Delivery code from the resident").fill(wrong);
  await runner.getByRole("button", { name: "Complete delivery" }).click();
  await expect(runner.getByRole("alert").filter({ hasText: "not correct" })).toBeVisible();

  await runner.getByLabel("Delivery code from the resident").fill(deliveryCode);
  await runner.getByRole("button", { name: "Complete delivery" }).click();
  await runner.waitForURL(/\/runner\?notice=delivered/);
  await expect(runner.getByRole("status")).toContainText("Delivery completed");

  // 6. The parcel is delivered everywhere
  await resident.goto(`/resident/parcels/${parcelId}`);
  await expect(resident.getByText("Delivered").first()).toBeVisible();
  const parcel = await db.parcel.findUniqueOrThrow({ where: { id: parcelId } });
  expect(parcel.status).toBe("DELIVERED");
});

test("failed attempt -> resident reschedules", async ({ browser }) => {
  const carrier = `${RUN_TAG}-failed`;
  const desk = await (await browser.newContext()).newPage();
  const resident = await (await browser.newContext()).newPage();
  const admin = await (await browser.newContext()).newPage();
  const runner = await (await browser.newContext()).newPage();

  await login(desk, "desk@cedarheights.demo");
  const parcelId = await registerParcel(desk, carrier);
  await login(resident, "resident01@cedarheights.demo");
  await bookFirstOpenWindow(resident, parcelId);
  await login(admin, "admin@cedarheights.demo");
  await assignToRunner1(admin, parcelId);
  await login(runner, "runner1@cedarheights.demo");
  const assignmentId = await startAsRunner(runner, parcelId);

  // Runner reports that nobody was home
  await runner.goto(`/runner/tasks/${assignmentId}`);
  await runner.getByRole("button", { name: "Report an issue" }).click();
  await runner.getByLabel("What happened?").selectOption("NOT_HOME");
  await runner.getByRole("button", { name: "Mark as failed" }).click();
  await runner.waitForURL(/\/runner\?notice=failed/);

  // The resident sees the failed attempt and books a new time
  await resident.goto(`/resident/parcels/${parcelId}`);
  await expect(resident.getByText("Failed attempt").first()).toBeVisible();
  await bookFirstOpenWindow(resident, parcelId);
  await expect(resident.getByRole("status").first()).toContainText("Delivery time confirmed");

  const parcel = await db.parcel.findUniqueOrThrow({ where: { id: parcelId } });
  expect(parcel.status).toBe("SCHEDULED");
  expect(parcel.currentSlotId).not.toBeNull();
});
