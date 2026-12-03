import { expect, test } from '@playwright/test';
import { WEB_URL } from './config';
import { closeTrackedContexts, loginAdmin, newTrackedContext, pair, register } from './support';

test.afterEach(closeTrackedContexts);

function statValue(page: import('@playwright/test').Page, label: string) {
  return page.getByText(label, { exact: true }).locator('xpath=..').locator('p').nth(1);
}

test.describe('admin dashboard', () => {
  test('admin pages are protected and regular users are rejected', async ({ browser }) => {
    const page = await (await newTrackedContext(browser)).newPage();
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin$/);

    const user = await register(page);
    await expect(page).toHaveURL(`${WEB_URL}/`);
    await page.goto('/admin/login');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password', { exact: true }).fill(user.password);
    await page.getByRole('button', { name: 'Sign in to dashboard' }).click();
    await expect(page.getByText('Invalid email or password')).toBeVisible();
  });

  test('live totals, connections and reports update in real time', async ({ browser }) => {
    const admin = await (await newTrackedContext(browser, { viewport: { width: 1440, height: 1000 } })).newPage();
    await loginAdmin(admin);
    await expect(admin.getByText('Live', { exact: true })).toBeVisible();
    await admin.waitForTimeout(2_500);
    const before = Number(await statValue(admin, 'Currently chatting').innerText());

    const [a] = await pair(browser);
    await expect(statValue(admin, 'Currently chatting')).toHaveText(String(before + 2), { timeout: 8_000 });

    await admin.getByRole('link', { name: 'Live Connections' }).first().click();
    const row = admin.locator('tbody tr:visible').first();
    await expect(row).toBeVisible();
    const first = await row.locator('td').last().innerText();
    await expect.poll(async () => row.locator('td').last().innerText(), { timeout: 5_000 }).not.toBe(first);

    await admin.getByRole('link', { name: 'Reports' }).first().click();
    await expect(admin.getByRole('tab', { name: /Open/ })).toBeVisible();
    const marker = `E2E report ${Date.now()}`;
    await a.page.getByRole('button', { name: 'Report' }).click();
    await a.page.getByRole('dialog').getByLabel('Spam or scam').check();
    await a.page.getByRole('dialog').getByLabel('Details (optional)').fill(marker);
    await a.page.getByRole('dialog').getByRole('button', { name: 'Send report' }).click();
    await expect(admin.getByText('New report received')).toBeVisible();

    const card = admin.locator('li').filter({ hasText: marker });
    await expect(card).toBeVisible();
    await card.getByRole('button', { name: 'Mark reviewed' }).click();
    await expect(card).toBeHidden();
    await admin.reload();
    await admin.getByRole('tab', { name: /Reviewed/ }).click();
    await expect(admin.locator('li').filter({ hasText: marker })).toBeVisible();

    const html = await admin.content();
    expect(html).not.toMatch(/127\.0\.0\.1|::1|guest:|g_[0-9a-f]{8}/);
  });
});
