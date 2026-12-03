import { expect, test } from '@playwright/test';

test('the status page reports API, database and Socket.IO as connected', async ({ page }) => {
  await page.goto('/status');
  const rows = page.locator('section li');
  await expect(rows.filter({ hasText: 'REST API' })).toContainText('Connected');
  await expect(rows.filter({ hasText: 'Database' })).toContainText('Connected');
  await expect(rows.filter({ hasText: 'Socket.IO' })).toContainText('Connected', { timeout: 15_000 });
  await expect(page.getByText('Failed')).toHaveCount(0);
});
