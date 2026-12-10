import bcrypt from "bcryptjs";
import { expect, test } from "@playwright/test";
import { db, loginWith, PASSWORD } from "./helpers";

const tag = Date.now();
const ownerEmail = `e2e-owner-${tag}@example.test`;
const societyName = `E2E Society ${tag}`;
const adminEmail = `e2e-admin-${tag}@example.test`;
const adminPassword = "TempPass#1234";
const csv = [
  "name,email,phone,building,flat",
  `Asha Rao,e2e-a-${tag}@example.test,,T,101`,
  `Vikram Shah,e2e-b-${tag}@example.test,,T,102`,
  `Meera Nair,e2e-c-${tag}@example.test,,U,201`,
  "",
].join("\n");

test.beforeAll(async () => {
  await db.user.create({
    data: { name: "E2E Owner", email: ownerEmail, passwordHash: await bcrypt.hash(PASSWORD, 10), isPlatformOwner: true },
  });
});

test.afterAll(async () => {
  const society = await db.society.findFirst({ where: { name: societyName } });
  if (society) {
    await db.auditLog.deleteMany({ where: { societyId: society.id } });
    await db.deliverySlot.deleteMany({ where: { societyId: society.id } });
    await db.societyMembership.deleteMany({ where: { societyId: society.id } });
    await db.flat.deleteMany({ where: { societyId: society.id } });
    await db.building.deleteMany({ where: { societyId: society.id } });
    await db.society.delete({ where: { id: society.id } });
  }
  await db.user.deleteMany({ where: { email: { contains: `${tag}@example.test` } } });
  await db.$disconnect();
});

test("platform owner creates a society, its admin imports residents from a CSV, and the owner can switch it off", async ({ browser }) => {
  const cedarBefore = await db.societyMembership.count({ where: { society: { slug: "cedar-heights" }, role: "RESIDENT" } });

  // 1. The owner creates the society and its first admin
  const owner = await (await browser.newContext()).newPage();
  await loginWith(owner, ownerEmail, PASSWORD);
  await expect(owner).toHaveURL(/\/platform/);
  await owner.goto("/platform/societies/new");
  await owner.getByLabel("Society name").fill(societyName);
  await owner.getByLabel("Admin's full name").fill("E2E Admin");
  await owner.getByLabel("Admin's email").fill(adminEmail);
  await owner.getByLabel("Temporary password").fill(adminPassword);
  await owner.getByRole("button", { name: "Create society" }).click();
  await owner.waitForURL(/\/platform\/societies\/[0-9a-f-]{36}\?created=1/);
  await expect(owner.getByRole("heading", { level: 1, name: societyName })).toBeVisible();

  // 2. The new admin signs in (to an empty society) and imports residents
  const admin = await (await browser.newContext()).newPage();
  await loginWith(admin, adminEmail, adminPassword);
  await expect(admin).toHaveURL(/\/admin/);
  await admin.goto("/admin/residents/import");
  await admin.getByLabel("CSV file").setInputFiles({ name: "residents.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await admin.getByRole("button", { name: "Preview import" }).click();
  await expect(admin.getByText("3 residents ready to import")).toBeVisible();
  await admin.getByRole("button", { name: "Import 3 residents" }).click();
  await expect(admin.getByRole("status").filter({ hasText: "3 residents imported" })).toBeVisible();
  await admin.goto("/admin/residents");
  await expect(admin.getByText("Asha Rao").first()).toBeVisible();

  // 3. The other society is untouched
  expect(await db.societyMembership.count({ where: { society: { slug: "cedar-heights" }, role: "RESIDENT" } })).toBe(cedarBefore);

  // 4. The owner deactivates the society: its admin can no longer sign in
  await owner.getByRole("button", { name: "Deactivate society" }).click();
  await owner.getByRole("button", { name: "Yes, deactivate" }).click();
  await expect(owner.getByRole("status").filter({ hasText: "Society deactivated" })).toBeVisible();

  const again = await (await browser.newContext()).newPage();
  await again.goto("/login");
  await again.getByLabel("Email").fill(adminEmail);
  await again.getByLabel("Password").fill(adminPassword);
  await again.getByRole("button", { name: "Sign in" }).click();
  await expect(again.getByRole("alert").filter({ hasText: "Incorrect email or password" })).toBeVisible();
});

test("a society admin cannot open the platform area", async ({ page }) => {
  await loginWith(page, "admin@cedarheights.demo", PASSWORD);
  await page.goto("/platform");
  await expect(page.getByText("You don't have access to that page")).toBeVisible();
});
