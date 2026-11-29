import { expect, test } from '@playwright/test';
import { axeScan, gotoStop } from '../../../tests/e2e/helpers.ts';

const mirror = '[data-test="mirror"]';
const prop = (page: import('@playwright/test').Page, name: string): Promise<number> =>
  page.locator(mirror).evaluate((el, n) => Number.parseFloat(el.style.getPropertyValue(n)), name);

test.describe('Pride: the Mirror', () => {
  test('mouse: tilt reaches but never passes 12 degrees, and the spotlight follows', async ({ page, isMobile }) => {
    test.skip(isMobile, 'fine pointer only');
    await gotoStop(page, 'pride');
    const box = (await page.locator(mirror).boundingBox())!;
    await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2, { steps: 5 });
    await expect.poll(() => prop(page, '--tilt-y')).toBeGreaterThan(11.5);
    expect(await prop(page, '--tilt-y')).toBeLessThanOrEqual(12);
    await page.mouse.move(box.x + box.width + 400, box.y + box.height / 2, { steps: 5 });
    await page.waitForTimeout(500);
    expect(await prop(page, '--tilt-y')).toBeLessThanOrEqual(12);

    await page.mouse.move(box.x + 40, box.y + 60, { steps: 5 });
    await expect.poll(() => prop(page, '--spot-x')).toBeLessThan(60);
    await page.mouse.move(box.x + box.width - 40, box.y + 60, { steps: 5 });
    await expect.poll(() => prop(page, '--spot-x')).toBeGreaterThan(box.width - 60);
  });

  test('focus reveals the whole inscription, which is always readable', async ({ page }) => {
    await gotoStop(page, 'pride');
    const m = page.locator(mirror);
    await expect(m).toHaveAttribute('data-reveal', 'spot');
    await expect(page.getByRole('group', { name: 'The Mirror' })).toContainText('INITIUM OMNIS PECCATI EST SUPERBIA');
    await m.focus();
    await expect(m).toHaveAttribute('data-reveal', 'full');
    await m.blur();
    await expect(m).toHaveAttribute('data-reveal', 'spot');
  });

  test('touch: a tap places the spotlight and 3 s of idle starts the drift', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'coarse pointer only');
    await gotoStop(page, 'pride');
    const box = (await page.locator(mirror).boundingBox())!;
    await page.touchscreen.tap(box.x + 30, box.y + 40);
    await expect.poll(() => prop(page, '--spot-x')).toBeLessThan(box.width / 2 - 40);
    const placed = await prop(page, '--spot-x');
    await page.waitForTimeout(4500);
    const a = await prop(page, '--spot-x');
    await page.waitForTimeout(1500);
    const b = await prop(page, '--spot-x');
    expect(Math.abs(a - placed) + Math.abs(b - a)).toBeGreaterThan(5);
  });

  test('reduced motion: no tilt, spotlight at the center', async ({ page, isMobile }) => {
    await gotoStop(page, 'pride', { motion: 'reduced' });
    const box = (await page.locator(mirror).boundingBox())!;
    if (!isMobile) await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2, { steps: 5 });
    await page.waitForTimeout(400);
    expect(await prop(page, '--tilt-y')).toBe(0);
    expect(await prop(page, '--tilt-x')).toBe(0);
    const w = await page.locator(mirror).evaluate((el) => (el as HTMLElement).offsetWidth);
    expect(Math.abs((await prop(page, '--spot-x')) - w / 2)).toBeLessThan(1);
    await page.locator(mirror).focus();
    await expect(page.locator(mirror)).toHaveAttribute('data-reveal', 'full');
  });

  test('axe finds no serious problems', async ({ page }) => {
    await gotoStop(page, 'pride');
    await axeScan(page);
  });
});
