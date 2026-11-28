import { expect, test } from '@playwright/test';
import { axeScan, countAudioContexts } from './helpers.ts';

test('page loads, heading visible, no console errors, axe clean', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  const audio = await countAudioContexts(page);

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await axeScan(page);
  expect(await audio()).toBe(0);
  expect(errors).toEqual([]);
});
