import { expect, test, type Page } from '@playwright/test';
import { axeScan, gotoStop } from '../../../tests/e2e/helpers.ts';

const pupil = (i: number): string => `[data-test="pupil-${i}"]`;
const card = (i: number): string => `[data-test="card-${i}"]`;
const mimic = '[data-test="mimic"]';

async function center(page: Page, sel: string): Promise<{ x: number; y: number }> {
  const b = (await page.locator(sel).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);
const stage = async (page: Page): Promise<{ x: number; y: number }> => {
  const b = (await page.locator('[data-layer-module="envy"]').boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

test.describe('Envy: the watchers', () => {
  test('pupils shift toward the mouse', async ({ page, isMobile }) => {
    test.skip(isMobile, 'fine pointer only');
    await gotoStop(page, 'envy');
    const rest = await center(page, pupil(0));
    const to = { x: rest.x + 300, y: rest.y + 150 };
    await page.mouse.move(rest.x, rest.y);
    await page.mouse.move(to.x, to.y, { steps: 4 });
    await expect.poll(async () => dist(await center(page, pupil(0)), to) - dist(rest, to), { timeout: 3000 }).toBeLessThan(-3);
  });

  test('focusing card 2 leans cards 1 and 3 and takes 40% of its glow', async ({ page }) => {
    await gotoStop(page, 'envy');
    await page.locator(card(1)).focus();
    await expect(page.locator(card(0))).toHaveAttribute('data-lean', '6');
    await expect(page.locator(card(2))).toHaveAttribute('data-lean', '-6');
    await expect(page.locator(card(3))).toHaveAttribute('data-lean', '0');
    await expect(page.locator(card(1))).toHaveAttribute('data-glow', '0.60');
  });

  test('with the mouse 200 px left of center the mimic settles 200 px right', async ({ page, isMobile }) => {
    test.skip(isMobile, 'fine pointer only');
    await gotoStop(page, 'envy');
    const mid = await stage(page);
    const y = mid.y;
    await page.mouse.move(mid.x - 200, y, { steps: 4 });
    await expect.poll(async () => Math.abs((await center(page, mimic)).x - (mid.x + 200)), { timeout: 3000 }).toBeLessThan(6);
  });

  test('a tap retargets the pupils and shows no mimic', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch only');
    await gotoStop(page, 'envy');
    const rest = await center(page, pupil(0));
    const vp = page.viewportSize()!;
    await page.touchscreen.tap(Math.min(vp.width - 5, rest.x + 140), Math.min(vp.height - 5, rest.y + 120));
    await expect
      .poll(async () => {
        const p = await center(page, pupil(0));
        return dist(p, rest);
      }, { timeout: 3000 })
      .toBeGreaterThan(1);
    await expect(page.locator(mimic)).toHaveCount(0);
  });

  test('reduced motion has no blink, no lean and no mimic', async ({ page, isMobile }) => {
    await gotoStop(page, 'envy', { motion: 'reduced' });
    await page.locator(card(1)).focus();
    await expect(page.locator(card(1))).toHaveAttribute('data-glow', '0.60');
    await expect(page.locator(card(0))).toHaveAttribute('data-lean', '0');
    await expect(page.locator(card(2))).toHaveAttribute('data-lean', '0');
    if (!isMobile) {
      const c = await center(page, card(3));
      await page.mouse.move(c.x, c.y, { steps: 3 });
    }
    await page.waitForTimeout(7000);
    await expect(page.locator(mimic)).toHaveCount(0);
    const lids = await page.$$eval('.eye__lid', (n) => n.map((e) => e.getAttribute('height')));
    for (const h of lids) expect(h).toBe('0');
  });

  test('axe finds no serious problems', async ({ page }) => {
    await gotoStop(page, 'envy');
    await axeScan(page);
  });
});
