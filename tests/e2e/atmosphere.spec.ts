import { expect, test } from '@playwright/test';
import { axeScan, gotoStop } from './helpers.ts';

async function open(page: import('@playwright/test').Page, query: string, motion: 'reduce' | 'no-preference' = 'no-preference'): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: motion });
  await page.goto(`/?debug=test${query}`);
  await page.waitForFunction(() => !!window.__inferno);
  await page.evaluate(() => window.__inferno!.ready);
  return errors;
}

test('?nogl shows the fallback and hides the canvas', async ({ page }) => {
  const errors = await open(page, '&nogl');
  await expect(page.locator('canvas.atmosphere')).toBeHidden();
  await expect(page.locator('.atmosphere-fallback')).toBeVisible();
  expect((await page.evaluate(() => window.__inferno!.atmosphere!())).mode).toBe('fallback');
  expect(errors).toEqual([]);
});

test('stops remain usable with ?nogl', async ({ page }) => {
  await open(page, '&nogl');
  for (const id of ['greed', 'sloth'] as const) {
    await page.evaluate((stop) => window.__inferno!.scrollToStop(stop, { instant: true }), id);
    expect(await page.evaluate(() => window.__inferno!.activeStop())).toBe(id);
    await expect(page.locator(`#${id}-title`)).toBeVisible();
  }
  await axeScan(page);
});

test('the canvas is aria-hidden and draws in full motion', async ({ page }) => {
  const errors = await open(page, '');
  await expect(page.locator('canvas.atmosphere')).toHaveAttribute('aria-hidden', 'true');
  const a = await page.evaluate(() => window.__inferno!.atmosphere!());
  expect(a.mode).toBe('webgl');
  expect(a.drawing).toBe(true);
  expect(a.bufferWidth).toBeGreaterThan(0);
  await expect.poll(async () => (await page.evaluate(() => window.__inferno!.atmosphere!())).frames).toBeGreaterThan(a.frames);
  await page.evaluate(() => window.__inferno!.scrollToStop('sloth', { instant: true }));
  await axeScan(page);
  expect(errors).toEqual([]);
});

test('in reduced motion the air is one still frame', async ({ page }) => {
  await gotoStop(page, 'wrath', { motion: 'reduced' });
  const before = await page.evaluate(() => window.__inferno!.atmosphere!());
  expect(before.drawing).toBe(false);
  const shot1 = await page.screenshot();
  await page.waitForTimeout(1000);
  const shot2 = await page.screenshot();
  expect(shot1.equals(shot2)).toBe(true);
  expect((await page.evaluate(() => window.__inferno!.atmosphere!())).frames).toBe(before.frames);
});

test('?debug=fps shows an aria-hidden overlay', async ({ page }) => {
  await open(page, ',fps');
  const overlay = page.locator('[data-test=fps-overlay]');
  await expect(overlay).toBeVisible();
  await expect(overlay).toHaveAttribute('aria-hidden', 'true');
  await expect(overlay).toContainText('fps');
});
