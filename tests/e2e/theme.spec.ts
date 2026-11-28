import { expect, test, type Page } from '@playwright/test';
import { STOPS } from '../../src/config/layers.ts';

function rgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
}

const rootBg = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--c-bg').trim());

test.describe('theme follows the active stop', () => {
  for (const stop of STOPS) {
    test(`${stop.id} sets --c-bg after the transition`, async ({ page }) => {
      await page.goto('/');
      await page.locator(`#${stop.id}`).evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'start' }));
      await expect.poll(() => rootBg(page), { timeout: 4000 }).toBe(rgb(stop.palette.bg));
      await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--c-accent').trim())).toBe(rgb(stop.palette.accent));
    });
  }

  test('the color glides in full motion and jumps in reduced motion', async ({ page }) => {
    const target = STOPS[3]!;
    for (const [mode, instant] of [['no-preference', false], ['reduce', true]] as const) {
      await page.emulateMedia({ reducedMotion: mode });
      await page.goto('/');
      await page.locator(`#${target.id}`).evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'start' }));
      if (instant) {
        await expect.poll(() => rootBg(page), { timeout: 400 }).toBe(rgb(target.palette.bg));
      } else {
        await page.waitForTimeout(300);
        const mid = await rootBg(page);
        expect(mid).not.toBe(rgb(target.palette.bg));
        expect(mid).not.toBe(rgb(STOPS[0]!.palette.bg));
        await expect.poll(() => rootBg(page), { timeout: 3000 }).toBe(rgb(target.palette.bg));
      }
    }
  });
});

test.describe('motion mode', () => {
  test('data-motion follows emulateMedia without a reload', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-motion', 'full');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(html).toHaveAttribute('data-motion', 'reduced');
    await expect.poll(() => page.evaluate(() => document.documentElement.style.transition)).toBe('none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(html).toHaveAttribute('data-motion', 'full');
  });
});

test.describe('fonts and typography', () => {
  test('fonts load from the same origin only', async ({ page, baseURL }) => {
    const origin = new URL(baseURL as string).origin;
    const foreign: string[] = [];
    const fonts: string[] = [];
    page.on('request', (r) => {
      if (!r.url().startsWith(origin) && !r.url().startsWith('data:')) foreign.push(r.url());
      if (/\.woff2?(\?|$)/.test(r.url())) fonts.push(r.url());
    });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    expect(foreign).toEqual([]);
    expect(fonts.length).toBeGreaterThan(0);
  });

  for (const stop of STOPS) {
    test(`${stop.id} heading uses its configured voice`, async ({ page }) => {
      await page.goto('/');
      const h = await page.locator(`#${stop.id}-title`).evaluate((el) => {
        const s = getComputedStyle(el);
        return { family: s.fontFamily, weight: s.fontWeight, style: s.fontStyle, tracking: s.letterSpacing, transform: s.textTransform };
      });
      expect(h.family).toContain(stop.voice.display === 'cinzel' ? 'Cinzel' : 'Cormorant Garamond');
      expect(h.weight).toBe(String(stop.voice.displayWeight));
      expect(h.style).toBe(stop.voice.displayItalic ? 'italic' : 'normal');
      expect(h.transform).toBe(stop.voice.displayCase);
      expect(h.tracking).not.toBe('normal');
    });
  }
});
