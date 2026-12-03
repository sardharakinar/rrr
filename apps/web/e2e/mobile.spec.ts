import { expect, test } from '@playwright/test';
import { closeTrackedContexts, messageBox, newTrackedContext, start } from './support';
import { devices } from '@playwright/test';

test.afterEach(closeTrackedContexts);

const PAGES = [
  '/',
  '/random-video-chat',
  '/random-text-chat',
  '/talk-to-strangers',
  '/how-it-works',
  '/safety',
  '/faq',
  '/about',
  '/contact',
  '/privacy-policy',
  '/terms',
  '/chat/text',
  '/chat/video',
  '/login',
  '/register',
  '/admin/login',
];

test.describe('mobile layout', () => {
  for (const path of PAGES) {
    test(`${path} has no horizontal overflow`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test('the mobile menu opens and navigates', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.locator('#mobile-menu').getByRole('link', { name: 'Text Chat' }).click();
    await expect(page).toHaveURL(/\/chat\/text$/);
  });

  test('two phones can match and chat', async ({ browser }) => {
    const pages = [];
    for (let i = 0; i < 2; i += 1) {
      const context = await newTrackedContext(browser, { ...devices['Pixel 7'] });
      const page = await context.newPage();
      await page.goto('/chat/text');
      await expect(page.getByText('Connecting to the chat server')).toBeHidden({ timeout: 15_000 });
      pages.push(page);
    }
    const [a, b] = pages as [import('@playwright/test').Page, import('@playwright/test').Page];
    await start(a);
    await start(b);
    await expect(b.getByText('Connected', { exact: true }).first()).toBeVisible();
    await messageBox(a).fill('hello from a phone');
    await messageBox(a).press('Enter');
    await expect(b.getByText('hello from a phone')).toBeVisible();
    for (const control of ['Stop', 'Next']) {
      await expect(a.getByRole('button', { name: control, exact: true })).toBeInViewport();
    }
  });

  test('video controls stay visible on a phone screen', async ({ browser }) => {
    const context = await newTrackedContext(browser, { ...devices['Pixel 7'] });
    const page = await context.newPage();
    await page.goto('/chat/video');
    await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeEnabled({ timeout: 15_000 });
    for (const name of ['Mute microphone', 'Turn camera off', 'Start']) {
      await expect(page.getByRole('button', { name, exact: true })).toBeInViewport();
    }
  });
});
