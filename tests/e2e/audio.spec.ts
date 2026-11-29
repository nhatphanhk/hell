import { expect, test } from '@playwright/test';
import { STOPS } from '../../src/config/layers.ts';
import { countAudioContexts, gotoStop } from './helpers.ts';

const toggle = '[data-test="sound-toggle"]';

test.describe('audio', () => {
  test('the worst-case offline render peaks at or below 0.126', async ({ page }) => {
    await gotoStop(page, 'surface');
    const peak = await page.evaluate(() => window.__inferno!.measureAudioPeak!(6));
    expect(peak).toBeGreaterThan(0.01);
    expect(peak).toBeLessThanOrEqual(0.126);
  });

  test('no AudioContext and no audio request until Sound is turned on', async ({ page }) => {
    const count = await countAudioContexts(page);
    const urls: string[] = [];
    page.on('request', (r) => urls.push(r.url()));
    await gotoStop(page, 'surface');
    await expect(page.locator(toggle)).toHaveAttribute('aria-pressed', 'false');
    for (const s of STOPS) await page.evaluate((id) => window.__inferno!.scrollToStop(id, { instant: true }), s.id);
    expect(await count()).toBe(0);
    expect(urls.filter((u) => /\.(mp3|ogg|wav|m4a|aac|flac|webm)(\?|$)/i.test(u))).toEqual([]);
  });

  test('the toggle creates one context, turns on and off, and is off again after a reload', async ({ page }) => {
    const count = await countAudioContexts(page);
    await gotoStop(page, 'surface');
    await page.locator(toggle).click();
    await expect(page.locator(toggle)).toHaveAttribute('aria-pressed', 'true');
    expect(await count()).toBe(1);
    await page.evaluate(() => window.__inferno!.scrollToStop('greed', { instant: true }));
    await page.locator(toggle).click();
    await expect(page.locator(toggle)).toHaveAttribute('aria-pressed', 'false');
    await page.locator(toggle).click();
    await expect(page.locator(toggle)).toHaveAttribute('aria-pressed', 'true');
    expect(await count()).toBe(1);
    await page.reload();
    await page.waitForFunction(() => !!window.__inferno);
    await expect(page.locator(toggle)).toHaveAttribute('aria-pressed', 'false');
  });

  test('without Web Audio the toggle is disabled and says so', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      delete w.AudioContext;
      delete w.webkitAudioContext;
    });
    await gotoStop(page, 'surface');
    await expect(page.locator(toggle)).toBeDisabled();
    await expect(page.locator(toggle)).toHaveText('Sound unavailable');
  });
});
