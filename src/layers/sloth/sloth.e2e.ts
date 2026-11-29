import { expect, test, type Page } from '@playwright/test';
import { axeScan, gotoStop } from '../../../tests/e2e/helpers.ts';

const root = '.sloth';
const shard = (i: number): string => `[data-test="shard-${i}"]`;
const lament = '[data-test="lament"]';
const rest = '[data-test="rest"]';
const ascend = '[data-test="ascend"]';

const centerX = (page: Page, i: number): Promise<number> =>
  page.locator(shard(i)).evaluate((n) => {
    const r = n.getBoundingClientRect();
    return r.left + r.width / 2;
  });
const opacity = (page: Page, sel: string): Promise<number> => page.locator(sel).evaluate((n) => Number(getComputedStyle(n).opacity));

test.describe('Sloth: frozen weight, Rest and Ascend', () => {
  test('a shard creeps toward the pointer without passing it', async ({ page, isMobile }) => {
    test.skip(isMobile, 'fine pointer only');
    await gotoStop(page, 'sloth');
    const box = (await page.locator(root).boundingBox())!;
    // Sample in the page once per frame for 1.5 s, so a slow test runner cannot stretch the window.
    const sampling = page.locator(shard(3)).evaluate(
      (n) =>
        new Promise<number[]>((resolve) => {
          const out: number[] = [];
          const start = performance.now();
          const step = (): void => {
            const r = n.getBoundingClientRect();
            out.push(r.left + r.width / 2);
            if (performance.now() - start < 1500) requestAnimationFrame(step);
            else resolve(out);
          };
          step();
        }),
    );
    await page.mouse.move(box.x + box.width * 0.1, box.y + box.height / 2);
    const samples = await sampling;
    expect(samples[0]! - samples.at(-1)!).toBeGreaterThan(5);
    await page.waitForTimeout(8000);
    const final = await centerX(page, 3);
    for (const x of samples) expect(x).toBeGreaterThanOrEqual(final - 1);
    expect(samples.at(-1)! - final).toBeGreaterThan(2);
  });

  test('heading words fade in and are fully visible by 5.5 s', async ({ page }) => {
    await gotoStop(page, 'sloth');
    await expect(page.locator('.layer__title .sloth-word').first()).toBeAttached();
    await page.waitForTimeout(5500);
    const all = await page.locator('[data-stop="sloth"] .sloth-word').evaluateAll((ws) => ws.map((w) => Number(getComputedStyle(w).opacity)));
    expect(all.length).toBeGreaterThan(5);
    for (const o of all) expect(o).toBeGreaterThan(0.99);
  });

  test('the lament dims after 11 s idle and recovers on mouse move', async ({ page, isMobile }) => {
    test.skip(isMobile, 'fine pointer only');
    await gotoStop(page, 'sloth');
    await page.mouse.move(20, 20);
    expect(await opacity(page, lament)).toBeGreaterThan(0.9);
    await page.waitForTimeout(11_500);
    expect(await opacity(page, lament)).toBeLessThan(0.5);
    await page.mouse.move(60, 60);
    await page.waitForTimeout(1800);
    expect(await opacity(page, lament)).toBeGreaterThan(0.95);
  });

  test('Rest relabels to Wake; Wake and scrolling restore', async ({ page, isMobile }) => {
    await gotoStop(page, 'sloth');
    await expect(page.locator(root)).toHaveAttribute('data-resting', 'false');
    await page.locator(rest).click();
    await expect(page.locator(root)).toHaveAttribute('data-resting', 'true');
    await expect(page.locator(rest)).toHaveText('Wake');
    await page.locator(rest).click();
    await expect(page.locator(root)).toHaveAttribute('data-resting', 'false');
    await expect(page.locator(rest)).toHaveText('Rest');
    await page.locator(rest).click();
    await expect(page.locator(root)).toHaveAttribute('data-resting', 'true');
    if (!isMobile) await page.mouse.wheel(0, 200);
    else await page.evaluate(() => window.scrollBy(0, 200));
    await expect(page.locator(root)).toHaveAttribute('data-resting', 'false');
    await expect(page.locator(rest)).toHaveText('Rest');
  });

  test('Ascend reaches the Gate: HUD 0 m and 18 °C, focus on the title, return line shown', async ({ page }) => {
    await gotoStop(page, 'sloth');
    await page.locator(ascend).click();
    await expect.poll(() => page.evaluate(() => window.__inferno!.activeStop()), { timeout: 12_000 }).toBe('surface');
    await expect.poll(() => page.evaluate(() => window.__inferno!.hud!()), { timeout: 8000 }).toMatchObject({ depth: 0, temperature: 18 });
    await expect(page.locator('#surface-title')).toBeFocused({ timeout: 8000 });
    await expect(page.locator('.gate__return')).toBeVisible();
  });

  test('the HUD lags behind a quick scroll while Sloth is active', async ({ page }) => {
    await gotoStop(page, 'envy');
    await page.evaluate(() => window.__inferno!.scrollToStop('sloth', { instant: true }));
    const depth = await page.evaluate(() => window.__inferno!.hud!().depth);
    expect(depth).toBeLessThan(4662);
    await expect.poll(() => page.evaluate(() => window.__inferno!.hud!().depth), { timeout: 15_000 }).toBe(4662);
  });

  test('reduced motion keeps shards still and Ascend instant', async ({ page, isMobile }) => {
    await gotoStop(page, 'sloth', { motion: 'reduced' });
    const before = await centerX(page, 3);
    if (!isMobile) {
      const box = (await page.locator(root).boundingBox())!;
      await page.mouse.move(box.x + 10, box.y + 10);
    }
    await page.waitForTimeout(1500);
    expect(await centerX(page, 3)).toBeCloseTo(before, 0);
    await expect(page.locator('.sloth-word')).toHaveCount(0);
    expect(await opacity(page, lament)).toBe(1);
    await page.locator(ascend).click();
    await expect.poll(() => page.evaluate(() => window.__inferno!.activeStop()), { timeout: 1500 }).toBe('surface');
    await expect(page.locator('#surface-title')).toBeFocused({ timeout: 1500 });
  });

  test('axe finds no serious problems', async ({ page }) => {
    await gotoStop(page, 'sloth');
    await page.waitForTimeout(5500);
    await axeScan(page);
  });
});
