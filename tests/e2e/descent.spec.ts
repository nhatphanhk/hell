import { expect, test } from '@playwright/test';
import { STOPS } from '../../src/config/layers.ts';

const IDS = ['surface', 'pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth'];

test.describe('static descent', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('renders 8 sections in order with their ids', async ({ page }) => {
    const ids = await page.locator('main > section').evaluateAll((els) => els.map((e) => e.id));
    expect(ids).toEqual(IDS);
    await expect(page.locator('main > footer')).toContainText('Longfellow');
  });

  test('one h1 and seven h2', async ({ page }) => {
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h2')).toHaveCount(7);
  });

  for (const stop of STOPS) {
    test(`${stop.id} shows its text`, async ({ page }) => {
      const section = page.locator(`#${stop.id}`);
      await expect(section).toHaveAttribute('data-stop', stop.id);
      await expect(section.locator(`#${stop.id}-title`)).toHaveText(stop.copy.title);
      const kicker = stop.order === 0 ? '.gate__subtitle' : '.layer__kicker';
      await expect(section.locator(kicker)).toHaveText(stop.copy.kicker);
      await expect(section.locator('cite').first()).toHaveText(stop.copy.epigraph.source);
      await expect(section.locator('blockquote p')).toContainText(stop.copy.epigraph.text.split(' / ')[0] as string);
      await expect(section.locator('.layer__body, .gate__body')).toHaveText(stop.copy.body);
      await expect(section.locator(`#${stop.id}-hint`)).toHaveText(stop.copy.instruction);
      await expect(section.locator('.layer__reading')).toHaveText(
        stop.order === 0
          ? 'At the surface · 0 m · 18 °C'
          : `${stop.depth.toLocaleString('en-US')} m below the surface · ${stop.temperature} °C`,
      );
    });
  }

  test('known readings', async ({ page }) => {
    await expect(page.locator('#greed .layer__reading')).toHaveText('1,332 m below the surface · 222 °C');
    await expect(page.locator('#sloth .layer__reading')).toHaveText('4,662 m below the surface · 666 °C');
  });

  test('the Gate CTA is a link to #pride', async ({ page }) => {
    const cta = page.locator('#surface a.gate__cta');
    await expect(cta).toHaveText('Begin Descent');
    await expect(cta).toHaveAttribute('href', '#pride');
  });

  test('every aria-labelledby and hint id exists', async ({ page }) => {
    for (const id of IDS) {
      await expect(page.locator(`#${id}-title`)).toHaveCount(1);
      await expect(page.locator(`#${id}-hint`)).toHaveCount(1);
    }
  });

  test('#greed in the URL jumps there natively', async ({ page }) => {
    await page.goto('/#greed');
    await expect(page.locator('#greed')).toBeInViewport();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });
});
