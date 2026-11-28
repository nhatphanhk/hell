import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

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
