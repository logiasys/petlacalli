import { expect, test } from '@playwright/test';

test.describe('Sprint 11 productive QA matrix', () => {
  test('shows user-facing error when bookmarks endpoint fails', async ({ page }) => {
    await page.route('**/api/bookmarks**', async (route) => {
      await route.abort('failed');
    });

    await page.goto('/');

    await expect(page.getByText(/error al cargar los datos/i)).toBeVisible();
  });

  test('exposes valid installable PWA manifest', async ({ page, request }) => {
    await page.goto('/');

    const response = await request.get('/manifest.json');
    expect(response.ok()).toBeTruthy();
    const manifest = await response.json();

    expect(manifest.name).toBeTruthy();
    expect(manifest.start_url).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(Array.isArray(manifest.icons)).toBeTruthy();
    expect(manifest.icons.length).toBeGreaterThan(0);
  });

  test('floating capture view loads key controls for quick operations', async ({ page }) => {
    await page.goto('/floating');

    await expect(page.getByRole('heading', { name: /captura r[aá]pida/i })).toBeVisible();
    await expect(page.getByLabel('URL')).toBeVisible();
    await expect(page.getByRole('button', { name: /guardar/i }).first()).toBeVisible();
  });

  test('sidepanel route remains available for compact capture flow', async ({ page }) => {
    await page.goto('/sidepanel');

    await expect(page.getByRole('heading', { name: /petlacalli panel/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /captura r[aá]pida/i })).toBeVisible();
  });

  test('extension guide route exposes local install flow', async ({ page }) => {
    await page.goto('/extension');

    await expect(page.getByRole('heading', { name: /petlacalli quick save/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /descargar zip/i })).toBeVisible();
  });
});
