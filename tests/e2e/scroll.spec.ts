import { expect, test, type Page } from '@playwright/test';
import { STOPS } from '../../src/config/layers.ts';
import type { StopId } from '../../src/config/schema.ts';
import { gotoStop, sampleStyle } from './helpers.ts';

const LAYERS = STOPS.filter((s) => s.order > 0).map((s) => s.id);

const activeStop = (page: Page) => page.evaluate(() => window.__inferno!.activeStop());
const scrollY = (page: Page) => page.evaluate(() => window.scrollY);
const opacity = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => Number(getComputedStyle(el).opacity));

/** Scroll position at `progress` (0 to 1) of a layer's pin, which is 150% of the viewport tall. */
async function atProgress(page: Page, id: StopId, progress: number): Promise<number> {
  return page.evaluate(
    ([stop, p]) => {
      const length = window.innerHeight * 1.5;
      const start = window.__inferno!.readingPoint(stop as StopId) - 0.2 * length;
      return start + length * (p as number);
    },
    [id, progress] as const,
  );
}

test.describe('full motion', () => {
  test('each layer stage is fixed while pinned and sampleStyle sees it stay fixed', async ({ page }) => {
    await gotoStop(page, 'pride');
    for (const id of LAYERS) {
      await page.evaluate((stop) => window.__inferno!.scrollToStop(stop, { instant: true }), id);
      const stage = page.locator(`#${id} .layer__stage`);
      const positions = await sampleStyle(stage, 'position', 150);
      expect(positions.length).toBeGreaterThan(1);
      expect(new Set(positions)).toEqual(new Set(['fixed']));
      await expect(page.locator(`#${id}`)).toHaveAttribute('data-stage', 'middle');
      expect(await activeStop(page)).toBe(id);
    }
  });

  test('the header fades in over progress 0 to 0.2 and returns when scrolling back', async ({ page }) => {
    await gotoStop(page, 'surface');
    const header = '#greed .layer__header';
    const setProgress = async (p: number) => {
      const y = await atProgress(page, 'greed', p);
      await page.evaluate((top) => window.scrollTo(0, top), y);
    };

    await setProgress(0.01);
    await expect.poll(() => opacity(page, header)).toBeLessThan(0.15);
    // Both bounds in one poll: a separate read can still see the previous frame's value.
    const midEntry = async () => {
      const o = await opacity(page, header);
      return o > 0.35 && o < 0.65;
    };
    await setProgress(0.1);
    await expect.poll(midEntry).toBe(true);
    await setProgress(0.5);
    await expect.poll(() => opacity(page, header)).toBe(1);
    await setProgress(0.95);
    await expect.poll(() => opacity(page, header)).toBeLessThan(0.4);
    await setProgress(0.5);
    await expect.poll(() => opacity(page, header)).toBe(1);
    await setProgress(0.1);
    await expect.poll(midEntry).toBe(true);
    await expect(page.locator('#greed')).toHaveAttribute('data-stage', 'entry');
  });

  test('a smooth jump lands on the reading point and focuses the heading', async ({ page }) => {
    await gotoStop(page, 'surface');
    await page.evaluate(() => window.__inferno!.scrollToStop('greed', { duration: 0.6 }));
    expect(await activeStop(page)).toBe('greed');
    const rp = await page.evaluate(() => window.__inferno!.readingPoint('greed'));
    expect(Math.abs((await scrollY(page)) - rp)).toBeLessThan(2);
    await expect(page.locator('#greed-title')).toBeFocused();
  });

  test('the Gate title fades out as the page moves on', async ({ page }) => {
    await gotoStop(page, 'surface');
    expect(await opacity(page, '.gate__title')).toBe(1);
    await page.evaluate(() => window.scrollTo(0, window.innerHeight * 0.9));
    await expect.poll(() => opacity(page, '.gate__title')).toBeLessThan(0.3);
  });
});

test.describe('reduced motion', () => {
  test('native scroll: no pin spacers and no scroll-driven transforms', async ({ page }) => {
    await gotoStop(page, 'envy', { motion: 'reduced' });
    expect(await page.evaluate(() => window.__inferno!.motion())).toBe('reduced');
    await expect(page.locator('.pin-spacer')).toHaveCount(0);
    await expect(page.locator('html.lenis')).toHaveCount(0);
    const animated = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('main *')].filter(
        (el) => el.style.transform !== '' || el.style.opacity !== '' || el.style.filter !== '' || getComputedStyle(el).transform !== 'none',
      ).length,
    );
    expect(animated).toBe(0);
    expect(await activeStop(page)).toBe('envy');
    const before = await scrollY(page);
    await page.mouse.wheel(0, 600);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(before);
  });

  test('switching motion at runtime rebuilds and keeps the stop', async ({ page }) => {
    await gotoStop(page, 'lust');
    await expect(page.locator('.pin-spacer').first()).toBeAttached();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('.pin-spacer')).toHaveCount(0);
    await expect.poll(() => activeStop(page)).toBe('lust');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('.pin-spacer').first()).toBeAttached();
    await expect.poll(() => activeStop(page)).toBe('lust');
  });
});

for (const motion of ['full', 'reduced'] as const) {
  test.describe(`${motion} motion`, () => {
    test('resizing keeps the active stop', async ({ page }) => {
      await gotoStop(page, 'lust', { motion });
      expect(await activeStop(page)).toBe('lust');
      const size = page.viewportSize()!;
      await page.setViewportSize({ width: size.width - 60, height: size.height - 100 });
      await page.waitForTimeout(500);
      await expect.poll(() => activeStop(page)).toBe('lust');
    });

    test('Page Down and #envy anchors still move the page', async ({ page }) => {
      await gotoStop(page, 'surface', { motion });
      await page.keyboard.press('PageDown');
      await expect.poll(() => scrollY(page)).toBeGreaterThan(100);
      await page.waitForTimeout(600); // let the browser's own smooth key scroll finish before the anchor jump
      await page.evaluate(() => {
        location.hash = 'envy';
      });
      await expect.poll(() => activeStop(page)).toBe('envy');
    });
  });
}
