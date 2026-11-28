import { test } from '@playwright/test';

test('capture page', async ({ page }, info) => {
  await page.goto('/');
  await page.screenshot({
    path: `artifacts/screenshots/${info.project.name}/surface-full.png`,
  });
});
