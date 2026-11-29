import { expect, test } from '@playwright/test';
import { LAYERS } from '../../src/config/layers.ts';
import { gotoStop } from './helpers.ts';

const slotOf = (id: string): string => `#${id} [data-slot="showcase"]`;

test.describe('layer registry', () => {
  test('every layer slot is mounted or shows the sigil', async ({ page }) => {
    await gotoStop(page, 'pride');
    for (const { id } of LAYERS) {
      const slot = page.locator(slotOf(id));
      await expect(slot).toHaveAttribute('data-module-state', /^(mounted|fallback)$/);
      const state = await slot.getAttribute('data-module-state');
      const shown = state === 'mounted' ? `[data-layer-module="${id}"]` : '[data-test="sigil"]';
      await expect(slot.locator(shown)).toHaveCount(1);
    }
  });

  test('?break=pride shows the sigil in Pride, leaves Greed alone, and the page still scrolls', async ({ page }) => {
    await gotoStop(page, 'pride');
    const greedBefore = await page.locator(slotOf('greed')).innerHTML();
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto('/?debug=test&break=pride#pride');
    await page.waitForFunction(() => !!window.__inferno);
    await page.evaluate(() => window.__inferno!.ready);

    await expect(page.locator(slotOf('pride'))).toHaveAttribute('data-module-state', 'fallback');
    await expect(page.locator(`${slotOf('pride')} [data-test="sigil"]`)).toContainText('This layer is still sealed.');
    expect(await page.locator(slotOf('greed')).innerHTML()).toBe(greedBefore);
    expect(errors.filter((e) => e.includes('pride'))).toHaveLength(1);

    await page.evaluate(() => window.__inferno!.scrollToStop('greed', { instant: true }));
    await expect.poll(() => page.evaluate(() => window.__inferno!.activeStop())).toBe('greed');
  });

  test('the sigil turns in full motion and holds still in reduced motion', async ({ page }) => {
    // Depends only on ?break=<id>, so it stays valid once every layer has a module.
    const open = async (motion: 'no-preference' | 'reduce'): Promise<void> => {
      await page.emulateMedia({ reducedMotion: motion });
      await page.goto('/?debug=test&break=greed#greed');
      await page.waitForFunction(() => !!window.__inferno);
      await page.evaluate(() => window.__inferno!.ready);
    };
    const name = (): Promise<string> =>
      page.locator('#greed .sigil__svg').evaluate((el) => getComputedStyle(el).animationName);
    await open('no-preference');
    expect(await name()).toBe('sigil-turn');
    await open('reduce');
    expect(await name()).toBe('none');
  });
});