import { expect, test } from '@playwright/test';
import { axeScan, gotoStop } from './helpers.ts';

test.describe('Halloween haunting & surprises', () => {
  test('idle reveals watching peripheral eyes and moving the pointer vanishes them', async ({ page, isMobile }) => {
    test.skip(isMobile, 'fine pointer idle test');
    await gotoStop(page, 'pride');
    const veil = page.locator('[data-test="haunt-veil"]');
    await expect(veil).toHaveAttribute('aria-hidden', 'true');
    await expect(veil).toHaveAttribute('data-state', 'dormant');

    await page.waitForTimeout(5000);
    await expect(veil).toHaveAttribute('data-state', 'watching');
    await expect(page.locator('[data-test="haunt-omen"]')).not.toHaveText('');

    await page.mouse.move(120, 120);
    await expect(veil).toHaveAttribute('data-state', 'dormant');
  });

  test('reduced motion hides the haunting veil and keeps title intact', async ({ page }) => {
    await gotoStop(page, 'envy', { motion: 'reduced' });
    await page.waitForTimeout(5000);
    await expect(page.locator('[data-test="haunt-veil"]')).toHaveAttribute('data-state', 'dormant');
    await expect(page).toHaveTitle('Inferno: The Seven Sins');
  });

  test('Pride mirror phantom appears and focus haunts the inscription', async ({ page }) => {
    await gotoStop(page, 'pride');
    const mirror = page.locator('[data-test="mirror"]');
    await expect(page.locator('[data-test="pride-phantom"]')).toHaveAttribute('aria-hidden', 'true');
    await mirror.focus();
    await expect(mirror).toHaveAttribute('data-haunted', 'true');
    await expect(page.locator('[data-test="pride-bleed"]')).toBeVisible();
    await axeScan(page);
  });

  test('Greed claws rise and 8th click springs the vault trap', async ({ page }) => {
    await gotoStop(page, 'greed');
    const root = page.locator('[data-layer-module="greed"]');
    const btn = page.locator('[data-test="magnet"]');
    for (let i = 0; i < 7; i++) await btn.click();
    await expect(root).toHaveAttribute('data-level', '7');
    await btn.click();
    await expect(root).toHaveAttribute('data-trapped', 'true');
    await expect(page.locator('[data-test="greed-taunt"]')).toContainText('VAULT');
    await axeScan(page);
  });

  test('Wrath triple strike triggers fury and reveals abyss eyes inside fractures', async ({ page }) => {
    await gotoStop(page, 'wrath');
    const btn = page.locator('[data-test="strike"]');
    for (let i = 0; i < 3; i++) await btn.click();
    await expect(page.locator('[data-layer-module="wrath"]')).toHaveAttribute('data-fury', 'true');
    await expect(page.locator('.fracture__abyss-eye').first()).toBeAttached();
    await axeScan(page);
  });

  test('Sloth Ascend reveals the Gate return twist', async ({ page }) => {
    await gotoStop(page, 'sloth', { motion: 'reduced' });
    await page.locator('[data-test="ascend"]').click();
    await expect.poll(() => page.evaluate(() => window.__inferno!.activeStop())).toBe('surface');
    await expect(page.locator('[data-test="gate-twist"]')).toBeVisible();
    await expect(page.locator('[data-test="gate-twist"]')).toContainText('Something climbed out behind you.');
  });
});
