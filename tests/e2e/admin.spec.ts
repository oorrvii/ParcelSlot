import { expect, test } from "@playwright/test";
import { db, login } from "./helpers";

// A date far in the future, so these windows never clash with real ones.
const day = new Date(Date.now() + (2000 + Math.floor(Math.random() * 800)) * 86_400_000).toISOString().slice(0, 10);

test.afterAll(async () => {
  await db.deliverySlot.deleteMany({ where: { date: new Date(`${day}T00:00:00Z`), startTime: "07:00" } });
  await db.$disconnect();
});

test("admin creates a delivery window and changes its capacity", async ({ page }) => {
  await login(page, "admin@cedarheights.demo");
  await page.goto("/admin/settings/windows");

  await page.getByLabel("From date", { exact: true }).fill(day);
  await page.getByLabel("To date", { exact: true }).fill(day);
  await page.getByLabel("Starts", { exact: true }).fill("07:00");
  await page.getByLabel("Ends", { exact: true }).fill("08:00");
  await page.getByLabel("Capacity", { exact: true }).first().fill("3");
  await page.getByRole("button", { name: "Create windows" }).click();
  await expect(page.getByRole("status").filter({ hasText: "1 window created" })).toBeVisible();

  await page.goto(`/admin/settings/windows?date=${day}`);
  const row = page.locator("li").filter({ hasText: "7:00 am – 8:00 am" });
  await row.getByLabel("Capacity").fill("5");
  await row.getByRole("button", { name: "Save" }).click();

  // The change is stored in the database...
  const where = { date: new Date(`${day}T00:00:00Z`), startTime: "07:00" };
  await expect.poll(async () => (await db.deliverySlot.findFirstOrThrow({ where })).capacity).toBe(5);

  // ...and still shown after a reload.
  await page.reload();
  await expect(page.locator("li").filter({ hasText: "7:00 am – 8:00 am" }).getByLabel("Capacity")).toHaveValue("5");
});

test("a resident cannot open admin pages", async ({ page }) => {
  await login(page, "resident01@cedarheights.demo");
  await page.goto("/admin");
  await expect(page.getByText("You don't have access to that page")).toBeVisible();
});

test("changing the password requires the current one", async ({ page }) => {
  await login(page, "resident02@cedarheights.demo");
  await page.goto("/resident/profile");
  await page.getByLabel("Current password").fill("definitely-wrong");
  await page.getByLabel("New password", { exact: true }).fill("SomethingNew#1");
  await page.getByLabel("Repeat new password").fill("SomethingNew#1");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "current password is not correct" })).toBeVisible();
});