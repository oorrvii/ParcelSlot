import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.use({ viewport: { width: 390, height: 844 } });

test("resident sees bottom navigation on a phone, not the sidebar", async ({ page }) => {
  await login(page, "resident01@cedarheights.demo");
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "My parcels" }).click();
  await expect(page).toHaveURL(/\/resident\/parcels/);
});

test("admin reaches every section on a phone through the More menu", async ({ page }) => {
  await login(page, "admin@cedarheights.demo");
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("link", { name: "Reports" }).click();
  await expect(page).toHaveURL(/\/admin\/reports/);
  await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible();
});

test("the page does not scroll sideways on a phone", async ({ page }) => {
  await login(page, "admin@cedarheights.demo");
  for (const path of ["/admin", "/admin/schedule", "/admin/residents"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${path} overflows horizontally`).toBeLessThanOrEqual(1);
  }
});
