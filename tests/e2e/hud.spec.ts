import { expect, test, type Page } from '@playwright/test';
import { STOPS } from '../../src/config/layers.ts';
import { formatDepth, formatTemp } from '../../src/core/depth.ts';
import type { StopId } from '../../src/config/schema.ts';
import { axeScan, gotoStop } from './helpers.ts';

const activeStop = (page: Page) => page.evaluate(() => window.__inferno!.activeStop());
const narrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 600;
const hash = (page: Page) => new URL(page.url()).hash;

/** Opens the Layers menu when the viewport collapses it. */
async function openNav(page: Page): Promise<void> {
  if (narrow(page)) await page.locator('.hud__menu').click();
}

for (const motion of ['full', 'reduced'] as const) {
  test.describe(`${motion} motion`, () => {
    test('at each reading point the HUD shows the exact values', async ({ page }) => {
      await gotoStop(page, 'surface', { motion });
      for (const s of STOPS) {
        await page.evaluate((id) => window.__inferno!.scrollToStop(id, { instant: true }), s.id);
        // Sloth eases with a 1.2 s damping time, so settling takes several seconds there.
        await expect.poll(() => page.evaluate(() => window.__inferno!.hud!()), { timeout: 15_000 }).toEqual({
          name: s.name,
          latin: s.latin,
          depth: s.depth,
          temperature: s.temperature,
        });
        await expect(page.locator('[data-test=hud-depth]')).toHaveText(formatDepth(s.depth));
        await expect(page.locator('[data-test=hud-temp]')).toHaveText(formatTemp(s.temperature));
        await expect(page.locator('[data-test=hud-name]')).toHaveText(s.name);
        await expect(page.locator('[data-test=hud-latin]')).toHaveText(s.latin);
        await expect(page.locator('.hud__nav a[aria-current="location"]')).toHaveAttribute('data-stop', s.id);
        await expect(page.locator('.hud__nav a[aria-current]')).toHaveCount(1);
      }
    });

    test('between two reading points the values lie between them', async ({ page }) => {
      await gotoStop(page, 'pride', { motion });
      const [a, b] = await page.evaluate(() => [window.__inferno!.readingPoint('pride'), window.__inferno!.readingPoint('greed')] as const);
      await page.evaluate((y) => window.scrollTo(0, y), (a + b) / 2);
      const mid = await expect
        .poll(async () => (await page.evaluate(() => window.__inferno!.hud!())).depth)
        .toBeGreaterThan(900)
        .then(() => page.evaluate(() => window.__inferno!.hud!()));
      expect(mid.depth).toBeLessThan(1100);
      expect(mid.temperature).toBeGreaterThan(150);
      expect(mid.temperature).toBeLessThan(185);
    });

    test('clicking Wrath lands there and focuses its heading', async ({ page }) => {
      await gotoStop(page, 'surface', { motion });
      await openNav(page);
      await page.locator('.hud__nav a[data-stop="wrath"]').click();
      await expect(page.locator('#wrath-title')).toBeFocused({ timeout: 10_000 });
      await expect.poll(() => activeStop(page)).toBe('wrath');
      const rp = await page.evaluate(() => window.__inferno!.readingPoint('wrath'));
      expect(Math.abs((await page.evaluate(() => window.scrollY)) - rp)).toBeLessThan(2);
      await expect(page.locator('.hud__nav a[aria-current="location"]')).toHaveAttribute('data-stop', 'wrath');
      if (narrow(page)) await expect(page.locator('.hud__menu')).toHaveAttribute('aria-expanded', 'false');
    });

    test('the hash follows scrolling without adding history entries', async ({ page }) => {
      await gotoStop(page, 'surface', { motion });
      const before = await page.evaluate(() => history.length);
      for (const id of ['envy', 'sloth', 'greed'] as StopId[]) {
        await page.evaluate((stop) => window.__inferno!.scrollToStop(stop, { instant: true }), id);
        await expect.poll(() => hash(page)).toBe(`#${id}`);
      }
      expect(await page.evaluate(() => history.length)).toBe(before);
    });

    test('the motion toggle flips aria-pressed and data-motion', async ({ page }) => {
      await gotoStop(page, 'lust', { motion });
      const toggle = page.locator('[data-test=motion-toggle]');
      const other = motion === 'full' ? 'reduced' : 'full';
      await expect(toggle).toHaveAttribute('aria-pressed', String(motion === 'reduced'));
      await toggle.click();
      await expect(page.locator('html')).toHaveAttribute('data-motion', other);
      await expect(toggle).toHaveAttribute('aria-pressed', String(other === 'reduced'));
      await expect.poll(() => activeStop(page)).toBe('lust');
      await toggle.click();
      await expect(page.locator('html')).toHaveAttribute('data-motion', motion);
      await expect(toggle).toHaveAttribute('aria-pressed', String(motion === 'reduced'));
    });

    test('one announcement after a fast scroll across several stops', async ({ page }) => {
      await gotoStop(page, 'surface', { motion });
      await page.evaluate(() => {
        const w = window as unknown as { __said: string[] };
        w.__said = [];
        const node = document.querySelector('[data-test=announcer]')!;
        new MutationObserver(() => {
          if (node.textContent) w.__said.push(node.textContent);
        }).observe(node, { childList: true, characterData: true, subtree: true });
      });
      for (const id of ['pride', 'lust', 'wrath', 'sloth'] as StopId[]) {
        await page.evaluate((stop) => window.__inferno!.scrollToStop(stop, { instant: true }), id);
      }
      await page.waitForTimeout(1200);
      expect(await page.evaluate(() => (window as unknown as { __said: string[] }).__said)).toEqual(['Now entering Sloth, Acedia']);
    });

    test('axe finds no serious violations at the Gate and in a layer', async ({ page }) => {
      await gotoStop(page, 'surface', { motion });
      await axeScan(page);
      await gotoStop(page, 'envy', { motion });
      await axeScan(page);
    });
  });
}

test('/#gluttony opens at Gluttony and /#nowhere at the Gate', async ({ page }) => {
  await gotoStop(page, 'gluttony');
  expect(await activeStop(page)).toBe('gluttony');
  await expect(page.locator('[data-test=hud-name]')).toHaveText('Gluttony');

  await page.goto('about:blank'); // a hash-only change would not reload the page
  await page.goto('/?debug=test#nowhere');
  await page.evaluate(() => window.__inferno!.ready);
  expect(await activeStop(page)).toBe('surface');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator('[data-test=hud-depth]')).toHaveText('0 m');
  await expect(page.locator('[data-test=hud-temp]')).toHaveText('18 °C');
});

// Guards the scroll.ts fix: Lenis must learn the pinned page height at once, or the first jump stops short.
test('the first jump from the Gate lands on a deep stop', async ({ page }) => {
  await gotoStop(page, 'surface');
  await page.evaluate(() => window.__inferno!.scrollToStop('sloth', { instant: true }));
  const rp = await page.evaluate(() => window.__inferno!.readingPoint('sloth'));
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - rp)).toBeLessThan(2);
  await expect.poll(() => activeStop(page)).toBe('sloth');
});

test('the skip link targets the descent', async ({ page }) => {
  await gotoStop(page, 'surface');
  await expect(page.locator('a.skip-link')).toHaveAttribute('href', '#descent');
  await expect(page.locator('main#descent')).toHaveAttribute('tabindex', '-1');
});

test('below 600 px the menu toggles aria-expanded and Escape returns focus', async ({ page }) => {
  test.skip(!narrow(page), 'menu exists only below 600 px');
  await gotoStop(page, 'surface');
  const menu = page.locator('.hud__menu');
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#hud-stops')).toBeHidden();
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#hud-stops')).toBeVisible();
  await page.locator('.hud__nav a[data-stop="pride"]').focus();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(menu).toBeFocused();
});

test('from 600 px the rail shows every stop and a depth marker', async ({ page }) => {
  test.skip(narrow(page), 'rail exists from 600 px');
  await gotoStop(page, 'surface');
  await expect(page.locator('.hud__nav a')).toHaveCount(STOPS.length);
  await expect(page.locator('.hud__menu')).toBeHidden();
  await expect(page.locator('.hud__marker')).toBeVisible();
  const boxes = await page.locator('.hud__nav a').evaluateAll((as) => as.map((a) => a.getBoundingClientRect().top));
  expect([...boxes].sort((x, y) => x - y)).toEqual(boxes);
  for (const a of await page.locator('.hud__nav a').all()) {
    const box = (await a.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});
