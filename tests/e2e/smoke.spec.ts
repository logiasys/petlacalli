import { test, expect } from "@playwright/test";
import { loginForE2E } from "./helpers/auth";

test.describe("Petlacalli smoke", () => {
  test("loads homepage and shows core navigation", async ({ page }) => {
    await loginForE2E(page);
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: /dashboard/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /whiteboard/i }),
    ).toBeVisible();
  });

  test("opens command palette with keyboard shortcut", async ({ page }) => {
    await loginForE2E(page, "palette-e2e@petlacalli.local");
    await page.goto("/");
    await page.keyboard.press("Control+KeyK");
    await expect(page.getByPlaceholder(/buscar accion/i)).toBeVisible();
  });
});
