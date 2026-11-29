import { expect, test } from '@playwright/test';
import { axeScan, gotoStop } from '../../../tests/e2e/helpers.ts';

const tile = (i: number): string => `[data-test="tile-${i}"]`;
const feast = '[data-test="feast"]';

test.describe('Gluttony: the feast', () => {
  test('hovering Honey 2.6 s gives it 4.00, gulps Marrow, row width unchanged', async ({ page, isMobile }) => {
    test.skip(isMobile, 'fine pointer only');
    await gotoStop(page, 'gluttony');
    const width = (await page.locator(feast).boundingBox())!.width;
    const b = (await page.locator(tile(2)).boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(2600);
    await expect(page.locator(tile(2))).toHaveAttribute('data-share', '4.00');
    await expect(page.locator(tile(2))).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator(tile(3))).toHaveAttribute('data-gulped', '');
    expect((await page.locator(feast).boundingBox())!.width).toBeCloseTo(width, 0);
    await expect(page.getByRole('button', { name: /Marrow/ })).toBeAttached();
    await page.mouse.move(5, 5);
    await expect(page.locator(tile(2))).toHaveAttribute('data-share', '1.00', { timeout: 2500 });
    await expect(page.locator(tile(3))).not.toHaveAttribute('data-gulped', '');
  });

  test('focus feeds; the last tile gulps its previous neighbor', async ({ page, isMobile }) => {
    test.skip(isMobile, 'fine pointer only');
    await gotoStop(page, 'gluttony');
    await page.locator(tile(4)).focus();
    await expect(page.locator(tile(3))).toHaveAttribute('data-gulped', '', { timeout: 4000 });
    await expect(page.locator(tile(4))).toHaveAttribute('data-share', '4.00');
  });

  test('mobile stacks vertically and a tap toggles', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'coarse pointer only');
    await gotoStop(page, 'gluttony');
    const a = (await page.locator(tile(0)).boundingBox())!;
    const c = (await page.locator(tile(1)).boundingBox())!;
    expect(c.y).toBeGreaterThan(a.y + a.height - 1);
    await page.locator(tile(1)).tap();
    await expect(page.locator(tile(1))).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator(tile(1))).toHaveAttribute('data-share', '4.00', { timeout: 4000 });
    await page.locator(tile(1)).tap();
    await expect(page.locator(tile(1))).toHaveAttribute('data-share', '1.00', { timeout: 2500 });
  });

  test('reduced motion applies at once', async ({ page, isMobile }) => {
    await gotoStop(page, 'gluttony', { motion: 'reduced' });
    if (isMobile) await page.locator(tile(0)).tap();
    else await page.locator(tile(0)).focus();
    await expect(page.locator(tile(0))).toHaveAttribute('data-share', '4.00', { timeout: 300 });
    await expect(page.locator(tile(1))).toHaveAttribute('data-gulped', '');
  });

  test('axe finds no serious problems', async ({ page }) => {
    await gotoStop(page, 'gluttony');
    await axeScan(page);
  });
});
