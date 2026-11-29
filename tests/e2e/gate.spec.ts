import { expect, test } from '@playwright/test';
import { axeScan, gotoStop } from './helpers.ts';

test('the Gate shows its copy, the CTA and the live particle field', async ({ page }) => {
  await gotoStop(page, 'surface');
  await expect(page.locator('h1')).toHaveText('Inferno UI');
  await expect(page.locator('.gate__subtitle')).toHaveText('The Seven Sins Descent');
  await expect(page.locator('.gate__epigraph')).toContainText('All hope abandon, ye who enter in!');
  await expect(page.locator('.gate__epigraph cite')).toHaveText('Inferno III.9');
  await expect(page.getByRole('link', { name: 'Begin Descent' })).toBeVisible();
  await expect(page.locator('.gate__cue')).toBeVisible();
  const p = await page.evaluate(() => window.__inferno!.particles!());
  expect(p.cap).toBeGreaterThan(0);
  expect(p.live).toBeGreaterThan(0);
  expect(p.live).toBeLessThanOrEqual(p.cap);
  await axeScan(page);
});

test('the particle canvas is aria-hidden and ignores the pointer', async ({ page }) => {
  await gotoStop(page, 'surface');
  const canvas = page.locator('canvas.particles');
  await expect(canvas).toHaveAttribute('aria-hidden', 'true');
  await expect(canvas).toHaveCSS('pointer-events', 'none');
});

for (const how of ['click', 'Enter'] as const) {
  test(`${how} on Begin Descent lands at Pride and focuses its title`, async ({ page }) => {
    await gotoStop(page, 'surface');
    const cta = page.getByRole('link', { name: 'Begin Descent' });
    if (how === 'click') await cta.click();
    else {
      await cta.focus();
      await page.keyboard.press('Enter');
    }
    await expect.poll(() => page.evaluate(() => window.__inferno!.activeStop()), { timeout: 8000 }).toBe('pride');
    await expect(page.locator('#pride-title')).toBeFocused();
  });
}

test('Space on Begin Descent also descends', async ({ page }) => {
  await gotoStop(page, 'surface');
  await page.getByRole('link', { name: 'Begin Descent' }).focus();
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => window.__inferno!.activeStop()), { timeout: 8000 }).toBe('pride');
  await expect(page.locator('#pride-title')).toBeFocused();
});

test('the scroll cue hides after scrolling', async ({ page }) => {
  await gotoStop(page, 'surface');
  await expect(page.locator('.gate__cue')).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: window.innerHeight * 0.5, behavior: 'instant' }));
  await expect(page.locator('.gate__cue')).toBeHidden();
});

test('reduced motion jumps instantly and keeps a still title and field', async ({ page }) => {
  await gotoStop(page, 'surface', { motion: 'reduced' });
  await expect(page.locator('.gate__title')).toHaveCSS('opacity', '1');
  await expect(page.locator('.gate__title div')).toHaveCount(0);
  const before = await page.evaluate(() => window.__inferno!.particles!());
  expect(before.live).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Begin Descent' }).click();
  await expect.poll(() => page.evaluate(() => window.__inferno!.activeStop())).toBe('pride');
  await expect(page.locator('#pride-title')).toBeFocused();
});

test('ascend returns to the Gate, shows the return line and focuses the heading', async ({ page }) => {
  await gotoStop(page, 'sloth', { motion: 'reduced' });
  await expect(page.locator('.gate__return')).toBeHidden();
  await page.evaluate(() => window.__inferno!.ascend!());
  await expect.poll(() => page.evaluate(() => window.__inferno!.activeStop())).toBe('surface');
  await expect(page.locator('.gate__return')).toBeVisible();
  await expect(page.locator('.gate__return')).toContainText('Thence we came forth to rebehold the stars.');
  await expect(page.locator('h1')).toBeFocused();
});