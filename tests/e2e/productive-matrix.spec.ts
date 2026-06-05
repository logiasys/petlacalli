import { expect, test } from "@playwright/test";
import { loginForE2E } from "./helpers/auth";

test.describe("Sprint 15/16 productive QA matrix", () => {
  test("shows user-facing error when bookmarks endpoint fails", async ({
    page,
  }) => {
    await loginForE2E(page, "error-e2e@petlacalli.local");

    await page.route("**/api/bookmarks**", async (route) => {
      await route.abort("failed");
    });

    await page.goto("/");

    await expect(page.getByText(/error al cargar los datos/i)).toBeVisible();
  });

  test("exposes valid installable PWA manifest", async ({ page, request }) => {
    await loginForE2E(page, "pwa-e2e@petlacalli.local");
    await page.goto("/");

    const response = await request.get("/manifest.json");
    expect(response.ok()).toBeTruthy();
    const manifest = await response.json();

    expect(manifest.name).toBeTruthy();
    expect(manifest.start_url).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(Array.isArray(manifest.icons)).toBeTruthy();
    expect(manifest.icons.length).toBeGreaterThan(0);
  });

  test("floating capture view loads key controls for quick operations", async ({
    page,
  }) => {
    await page.goto("/floating");

    await expect(
      page.getByRole("heading", { name: /captura r[aá]pida/i }),
    ).toBeVisible();
    await expect(page.getByLabel("URL")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /guardar/i }).first(),
    ).toBeVisible();
  });

  test("sidepanel route remains available for compact capture flow", async ({
    page,
  }) => {
    await page.goto("/sidepanel");

    await expect(
      page.getByRole("heading", { name: /petlacalli panel/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /capturar recurso/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /guardar secreto/i }),
    ).toBeVisible();
  });

  test("offline fallback document is cacheable for PWA recovery", async ({
    request,
  }) => {
    const response = await request.get("/offline.html");
    expect(response.ok()).toBeTruthy();
    const body = await response.text();
    expect(body).toContain("Petlacalli");
  });

  test("quick-add surface exposes keyboard labels for AA capture", async ({
    page,
  }) => {
    await page.goto("/quick-add?url=https%3A%2F%2Fexample.com%2Faa&title=AA");

    await expect(
      page.getByRole("heading", { name: /guardar r[aá]pido/i }),
    ).toBeVisible();
    await expect(page.getByLabel("URL")).toBeVisible();
    await expect(page.getByLabel("Título")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /cerrar captura r[aá]pida/i }),
    ).toBeVisible();
  });

  test("exposes MCP function catalog for app capabilities", async ({ request }) => {
    const response = await request.get("/api/mcp");
    expect(response.ok()).toBeTruthy();
    const body = await response.json();

    expect(body.success).toBe(true);
    expect(Array.isArray(body.data.functions)).toBeTruthy();
    expect(
      body.data.functions.some((item: { name: string }) => item.name === "resources.crud"),
    ).toBeTruthy();
    expect(
      body.data.functions.some((item: { name: string }) => item.name === "release.rcDryRun"),
    ).toBeTruthy();
    expect(
      body.data.tools.some(
        (item: { name: string }) => item.name === "petlacalli.explain_available_actions",
      ),
    ).toBeTruthy();
    expect(body.data.actionsGuide).toContain("Petlacalli MCP available actions");
  });

  test("extension guide route exposes local install flow", async ({ page }) => {
    await page.goto("/extension");

    await expect(
      page.getByRole("heading", { name: /petlacalli quick save/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /descargar zip/i }),
    ).toBeVisible();
  });
});
