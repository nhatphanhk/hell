import { expect, test } from '@playwright/test';
import { axeScan, gotoStop } from '../../../tests/e2e/helpers.ts';

const magnet = '[data-test="magnet"]';
const hoard = '[data-test="hoard"]';
const announcer = '[data-test="announcer"]';
const root = '[data-layer-module="greed"]';

test.describe('Greed: the magnet', () => {
  test('mouse 100 px from the center pulls the button about 35 px', async ({ page, isMobile }) => {
    test.skip(isMobile, 'fine pointer only');
    await gotoStop(page, 'greed');
    const box = (await page.locator(magnet).boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx + 100, cy, { steps: 6 });
    await expect.poll(async () => (await page.locator(magnet).boundingBox())!.x - box.x).toBeGreaterThan(30);
    const moved = (await page.locator(magnet).boundingBox())!.x - box.x;
    expect(moved).toBeLessThan(40);
    await page.mouse.move(cx + 400, cy, { steps: 6 });
    await expect.poll(async () => Math.abs((await page.locator(magnet).boundingBox())!.x - box.x), { timeout: 4000 }).toBeLessThan(1);
  });

  test('seven clicks reach 127 coins, the eighth loses them', async ({ page }) => {
    await gotoStop(page, 'greed');
    const b = page.locator(magnet);
    for (let i = 1; i <= 7; i++) await b.click();
    await expect(page.locator(hoard)).toHaveText('127');
    await expect(page.locator(root)).toHaveAttribute('data-level', '7');
    await expect(page.locator(announcer)).toHaveText('Hoard: 127 coins');
    await b.click();
    await expect(page.locator(hoard)).toHaveText('0');
    await expect(page.locator(root)).toHaveAttribute('data-level', '0');
    await expect(page.locator(announcer)).toContainText('collapses');
  });

  test('Enter and Space each activate', async ({ page }) => {
    await gotoStop(page, 'greed');
    await page.locator(magnet).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator(hoard)).toHaveText('1');
    await page.keyboard.press('Space');
    await expect(page.locator(hoard)).toHaveText('3');
  });

  test('touch: a tap activates and nothing pulls', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'coarse pointer only');
    await gotoStop(page, 'greed');
    const before = (await page.locator(magnet).boundingBox())!;
    await page.locator(magnet).tap();
    await expect(page.locator(hoard)).toHaveText('1');
    await page.waitForTimeout(300);
    const after = (await page.locator(magnet).boundingBox())!;
    expect(Math.abs(after.x - before.x)).toBeLessThan(1);
  });

  test('reduced motion: the button stays still while the counter climbs', async ({ page, isMobile }) => {
    await gotoStop(page, 'greed', { motion: 'reduced' });
    const before = (await page.locator(magnet).boundingBox())!;
    if (!isMobile) await page.mouse.move(before.x + before.width / 2 + 100, before.y + before.height / 2, { steps: 5 });
    await page.waitForTimeout(400);
    const after = (await page.locator(magnet).boundingBox())!;
    expect(Math.abs(after.x - before.x)).toBeLessThan(1);
    await page.locator(magnet).click();
    await page.locator(magnet).click();
    await expect(page.locator(hoard)).toHaveText('3');
    await expect(page.locator(root)).toHaveAttribute('data-level', '2');
  });

  test('axe finds no serious problems', async ({ page }) => {
    await gotoStop(page, 'greed');
    await axeScan(page);
  });
});
