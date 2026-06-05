import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

export async function loginForE2E(page: Page, email = "e2e@petlacalli.local") {
  const response = await page.request.post("/api/auth/login", {
    data: {
      email,
      name: "E2E Tester",
      accessCode: process.env.E2E_ACCESS_CODE || undefined,
    },
  });

  expect(response.ok()).toBeTruthy();
}
