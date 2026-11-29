import { expect, type Page, test } from '@playwright/test';
import { axeScan, gotoStop } from '../../../tests/e2e/helpers.ts';

const fracture = '[data-test="fracture"]';
const wrath = '[data-layer-module="wrath"]';

const center = async (page: Page): Promise<{ x: number; y: number }> => {
  const b = (await page.locator(wrath).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 3 };
};

test.describe('Wrath: strike and fracture', () => {
  test('one click adds one fracture that is gone after 3 s', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse click');
    await gotoStop(page, 'wrath');
    const p = await center(page);
    await page.mouse.click(p.x, p.y);
    await expect(page.locator(fracture)).toHaveCount(1);
    await page.waitForTimeout(3000);
    await expect(page.locator(fracture)).toHaveCount(0);
  });

  test('10 clicks within 1 s register 3 strikes', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse click');
    await gotoStop(page, 'wrath');
    const p = await center(page);
    for (let i = 0; i < 10; i++) await page.mouse.click(p.x + i, p.y);
    await expect(page.locator(wrath)).toHaveAttribute('data-strikes', '3');
    await expect(page.locator(fracture)).toHaveCount(3);
  });

  test('never more than 8 fractures', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse click');
    await gotoStop(page, 'wrath');
    const p = await center(page);
    for (let round = 0; round < 4; round++) {
      for (let i = 0; i < 3; i++) await page.mouse.click(p.x + i * 5, p.y);
      expect(await page.locator(fracture).count()).toBeLessThanOrEqual(8);
      await page.waitForTimeout(1050);
    }
    expect(await page.locator(fracture).count()).toBeLessThanOrEqual(8);
  });

  test('Enter on Strike strikes near the center', async ({ page }) => {
    await gotoStop(page, 'wrath');
    await page.locator('[data-test="strike"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator(fracture)).toHaveCount(1);
    await expect(page.locator(wrath)).toHaveAttribute('data-strikes', '1');
  });

  test('tap strikes on mobile', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch only');
    await gotoStop(page, 'wrath');
    const p = await center(page);
    await page.touchscreen.tap(p.x, p.y);
    await expect(page.locator(fracture)).toHaveCount(1);
  });

  test('the frame shakes within 8 px and settles by 300 ms', async ({ page }) => {
    await gotoStop(page, 'wrath');
    const samples = await page.evaluate(
      () =>
        new Promise<Array<{ t: number; x: number; y: number }>>((resolve) => {
          const frame = document.querySelector('[data-stop="wrath"] .layer__frame') as HTMLElement;
          const btn = document.querySelector('[data-test="strike"]') as HTMLElement;
          const out: Array<{ t: number; x: number; y: number }> = [];
          const t0 = performance.now();
          btn.click();
          const step = (): void => {
            const m = new DOMMatrixReadOnly(getComputedStyle(frame).transform);
            out.push({ t: performance.now() - t0, x: m.m41, y: m.m42 });
            if (performance.now() - t0 < 500) requestAnimationFrame(step);
            else resolve(out);
          };
          step();
        }),
    );
    expect(samples.some((s) => Math.hypot(s.x, s.y) > 0.5)).toBe(true);
    for (const s of samples) expect(Math.hypot(s.x, s.y)).toBeLessThanOrEqual(8.01);
    for (const s of samples.filter((v) => v.t > 360)) expect(Math.hypot(s.x, s.y)).toBeLessThan(0.01);
  });

  test('reduced motion has no frame transform and no haze', async ({ page }) => {
    await gotoStop(page, 'wrath', { motion: 'reduced' });
    await page.locator('[data-test="strike"]').click();
    await expect(page.locator(fracture)).toHaveCount(1);
    await page.waitForTimeout(150);
    const transform = await page.locator('[data-stop="wrath"] .layer__frame').evaluate((el) => getComputedStyle(el).transform);
    expect(transform === 'none' || transform === 'matrix(1, 0, 0, 1, 0, 0)').toBe(true);
    await expect(page.locator('[data-stop="wrath"] h2')).not.toHaveClass(/wrath-haze/);
  });

  test('full motion hazes the heading', async ({ page }) => {
    await gotoStop(page, 'wrath');
    await expect(page.locator('[data-stop="wrath"] h2')).toHaveClass(/wrath-haze/);
  });

  test('axe finds no serious problems', async ({ page }) => {
    await gotoStop(page, 'wrath');
    await axeScan(page);
  });
});
