import { test } from '@playwright/test';
import { STOPS } from '../../src/config/layers.ts';
import { gotoStop } from '../e2e/helpers.ts';

/** One screenshot per stop and motion mode: artifacts/screenshots/<project>/<stop>-<motion>.png. */
for (const stop of STOPS) {
  for (const motion of ['full', 'reduced'] as const) {
    test(`capture ${stop.id} ${motion}`, async ({ page }, info) => {
      await gotoStop(page, stop.id, { motion });
      await page.waitForFunction((s) => window.__inferno!.hud!().depth === s.depth, { depth: stop.depth });
      await page.waitForTimeout(1500); // theme transition (1.2 s) settles
      await page.screenshot({
        path: `artifacts/screenshots/${info.project.name}/${stop.id}-${motion}.png`,
        scale: 'css', // keeps every image under 2000 px
      });
    });
  }
}
