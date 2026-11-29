import { expect, test, type Page } from '@playwright/test';
import { axeScan, gotoStop } from '../../../tests/e2e/helpers.ts';

const ring = (i: number): string => `[data-test="ring-${i}"]`;
const pane = (i: number): string => `[data-test="pane-${i}"]`;

async function center(page: Page, sel: string): Promise<{ x: number; y: number }> {
  const b = (await page.locator(sel).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

test.describe('Lust: aura and glass', () => {
  test('after a mouse move ring 0 is closer to the pointer than ring 2', async ({ page, isMobile }) => {
    test.skip(isMobile, 'fine pointer only');
    await gotoStop(page, 'lust');
    const c = await center(page, ring(0));
    const to = { x: c.x + 180, y: c.y + 40 };
    await page.mouse.move(c.x, c.y);
    await page.mouse.move(to.x, to.y, { steps: 4 });
    await expect
      .poll(async () => dist(await center(page, ring(2)), to) - dist(await center(page, ring(0)), to), { timeout: 3000 })
      .toBeGreaterThan(3);
  });

  test('a pane 50 px from the pointer bends between 0 and 24 px', async ({ page, isMobile }) => {
    test.skip(isMobile, 'fine pointer only');
    await gotoStop(page, 'lust');
    const c = await center(page, pane(1));
    await page.mouse.move(c.x + 400, c.y);
    await page.mouse.move(c.x + 50, c.y, { steps: 5 });
    await expect.poll(async () => Number(await page.locator(pane(1)).getAttribute('data-bend')), { timeout: 3000 }).toBeGreaterThan(5);
    const bend = Number(await page.locator(pane(1)).getAttribute('data-bend'));
    expect(bend).toBeLessThanOrEqual(24);
  });

  test('focusing a pane moves the aura toward it', async ({ page }) => {
    await gotoStop(page, 'lust');
    const p = await center(page, pane(2));
    await page.locator(pane(2)).focus();
    await expect.poll(async () => dist(await center(page, ring(0)), p), { timeout: 3000 }).toBeLessThan(40);
  });

  test('without backdrop-filter the root gets lust--flat', async ({ page }) => {
    await page.addInitScript(() => {
      CSS.supports = () => false;
    });
    await gotoStop(page, 'lust');
    await expect(page.locator('[data-layer-module="lust"]')).toHaveClass(/lust--flat/);
  });

  test('reduced motion keeps the aura centered and the panes still', async ({ page, isMobile }) => {
    await gotoStop(page, 'lust', { motion: 'reduced' });
    const root = (await page.locator('[data-layer-module="lust"]').boundingBox())!;
    const mid = { x: root.x + root.width / 2, y: root.y + root.height / 2 };
    const before = await center(page, pane(0));
    if (!isMobile) await page.mouse.move(before.x + 50, before.y, { steps: 5 });
    await page.waitForTimeout(500);
    expect(dist(await center(page, ring(0)), mid)).toBeLessThan(2);
    expect(dist(await center(page, pane(0)), before)).toBeLessThan(1);
  });

  test('axe finds no serious problems', async ({ page }) => {
    await gotoStop(page, 'lust');
    await axeScan(page);
  });
});
