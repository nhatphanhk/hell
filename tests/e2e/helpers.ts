import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page } from '@playwright/test';
import type { StopId } from '../../src/config/schema.ts';

/** Fails on serious or critical axe violations. */
export async function axeScan(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

/**
 * Wraps the AudioContext constructor before page scripts run.
 * Call before `page.goto`; read the count with `await page.evaluate(() => window.__audioContexts)`.
 * Returns a getter for convenience.
 */
export async function countAudioContexts(page: Page): Promise<() => Promise<number>> {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__audioContexts = 0;
    const Orig = w.AudioContext as (new (...a: unknown[]) => unknown) | undefined;
    if (!Orig) return;
    w.AudioContext = function (this: unknown, ...args: unknown[]) {
      (w.__audioContexts as number)++;
      return new Orig(...args);
    };
    (w.AudioContext as { prototype: unknown }).prototype = Orig.prototype;
  });
  return () => page.evaluate(() => (window as unknown as { __audioContexts: number }).__audioContexts);
}

/**
 * Loads `/?debug=test#<id>` with the motion preference emulated, then waits for `window.__inferno.ready`
 * (fonts, layout and the initial hash applied). The page ends at the stop's reading point.
 */
export async function gotoStop(page: Page, id: StopId, { motion = 'full' }: { motion?: 'full' | 'reduced' } = {}): Promise<void> {
  await page.emulateMedia({ reducedMotion: motion === 'reduced' ? 'reduce' : 'no-preference' });
  await page.goto(`/?debug=test#${id}`);
  await page.waitForFunction(() => !!window.__inferno);
  await page.evaluate(() => window.__inferno!.ready);
}

/**
 * Samples a computed style once per animation frame for `ms` milliseconds and returns every value.
 * `prop` is the CSS name, e.g. `opacity` or `background-color`.
 */
export function sampleStyle(locator: Locator, prop: string, ms: number): Promise<string[]> {
  return locator.evaluate(
    (el, { prop, ms }) =>
      new Promise<string[]>((resolve) => {
        const values: string[] = [];
        const start = performance.now();
        const step = (): void => {
          values.push(getComputedStyle(el).getPropertyValue(prop));
          if (performance.now() - start < ms) requestAnimationFrame(step);
          else resolve(values);
        };
        step();
      }),
    { prop, ms },
  );
}
