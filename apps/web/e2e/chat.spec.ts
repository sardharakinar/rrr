import { expect, test, type Page } from '@playwright/test';
import { WEB_URL } from './config';
import {
  adminSnapshot,
  closeTrackedContexts,
  connectedBadge,
  loginAdmin,
  messageBox,
  newTrackedContext,
  openChat,
  pair,
  register,
  start,
} from './support';

test.afterEach(closeTrackedContexts);

async function expectConsistentServerState(adminPage: Page) {
  await expect
    .poll(async () => {
      const snapshot = await adminSnapshot(adminPage.context());
      return snapshot.totals.chatting === snapshot.connections.length * 2;
    }, { timeout: 8_000 })
    .toBe(true);
}

test.describe('matchmaking and text chat', () => {
  test('two strangers are matched and can message each other', async ({ browser }) => {
    const [a, b] = await pair(browser);
    await messageBox(a.page).fill('Hello from A 👋');
    await messageBox(a.page).press('Enter');
    await expect(b.page.getByText('Hello from A 👋')).toBeVisible();
    await expect(a.page.getByLabel('Delivered').first()).toBeVisible();
    await messageBox(b.page).fill('Hi A');
    await messageBox(b.page).press('Enter');
    await expect(a.page.getByText('Hi A')).toBeVisible();
  });

  test('typing indicator appears and clears', async ({ browser }) => {
    const [a, b] = await pair(browser);
    await messageBox(a.page).pressSequentially('typing…', { delay: 50 });
    await expect(b.page.getByText('Stranger is typing…')).toBeVisible();
    await messageBox(a.page).fill('');
    await messageBox(a.page).blur();
    await expect(b.page.getByText('Stranger is typing…')).toBeHidden({ timeout: 7_000 });
  });

  test('HTML and scripts in messages are shown as text, never executed', async ({ browser }) => {
    const [a, b] = await pair(browser);
    let dialogOpened = false;
    b.page.on('dialog', async (dialog) => {
      dialogOpened = true;
      await dialog.dismiss();
    });
    const payload = '<img src=x onerror="alert(1)"><script>alert(2)</script>';
    await messageBox(a.page).fill(payload);
    await messageBox(a.page).press('Enter');
    await expect(b.page.getByText(payload)).toBeVisible();
    await b.page.waitForTimeout(500);
    expect(dialogOpened).toBe(false);
    expect(await b.page.locator('[role=log] img[src=x]').count()).toBe(0);
  });

  test('Next and Stop notify the partner', async ({ browser }) => {
    const [a, b] = await pair(browser);
    await a.page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(b.page.getByText('The stranger skipped to someone else.')).toBeVisible();
    await expect(messageBox(b.page)).toBeDisabled();
    await a.context.close();
    await b.context.close();

    const [c, d] = await pair(browser);
    await c.page.getByRole('button', { name: 'Stop', exact: true }).click();
    await expect(d.page.getByText('The stranger left the chat.')).toBeVisible();
  });

  test('leaving the page (client-side navigation) disconnects and tells the partner', async ({ browser }) => {
    const [a, b] = await pair(browser);
    await a.page.getByRole('link', { name: 'Stranger Chat home' }).click();
    await expect(a.page).toHaveURL(`${WEB_URL}/`);
    await expect(b.page.getByText('The stranger disconnected.')).toBeVisible();
  });

  test('a report can be sent during the chat and right after the partner leaves', async ({ browser }) => {
    const [a, b] = await pair(browser);
    await b.page.getByRole('button', { name: 'Report' }).click();
    await b.page.getByRole('dialog').getByLabel('Harassment or bullying').check();
    await b.page.getByRole('dialog').getByRole('button', { name: 'Send report' }).click();
    await expect(b.page.getByText('Report sent')).toBeVisible();
    await expect(b.page.getByRole('button', { name: 'Report' })).toBeHidden();

    await b.page.getByRole('button', { name: 'Stop', exact: true }).click();
    await expect(a.page.getByText('The stranger left the chat.')).toBeVisible();
    await a.page.getByRole('button', { name: 'Report' }).click();
    await a.page.getByRole('dialog').getByLabel('Spam or scam').check();
    await a.page.getByRole('dialog').getByRole('button', { name: 'Send report' }).click();
    await expect(a.page.getByText('Report sent')).toBeVisible();
  });

  test('a logged-in user cannot chat in two tabs at once; takeover moves the chat', async ({ browser }) => {
    const context = await newTrackedContext(browser);
    const registration = await context.newPage();
    await register(registration);
    await expect(registration).toHaveURL(`${WEB_URL}/`);

    const tab1 = await openChat(browser, 'text', { context });
    await start(tab1.page);
    await expect(tab1.page.getByText('Looking for a stranger').first()).toBeVisible();

    const tab2 = await openChat(browser, 'text', { context });
    await start(tab2.page);
    await expect(tab2.page.getByRole('dialog')).toContainText('already chatting in another tab');
    await tab2.page.getByRole('button', { name: 'Use this tab instead' }).click();
    await expect(tab2.page.getByText('Looking for a stranger').first()).toBeVisible();
    await expect(tab1.page.getByText('Your chat moved to another tab.')).toBeVisible();
  });
});

test.describe('race conditions', () => {
  test('both partners pressing Next at the same moment never produces a double match', async ({ browser }) => {
    const admin = await (await newTrackedContext(browser)).newPage();
    await loginAdmin(admin);
    const [a, b] = await pair(browser);
    const [c, d] = await pair(browser);
    await Promise.all(
      [a, b, c, d].map((user) =>
        user.page.getByRole('button', { name: 'Next', exact: true }).click({ timeout: 2_000 }).catch(() => undefined),
      ),
    );
    await expectConsistentServerState(admin);
    for (const user of [a, b, c, d]) {
      await expect(
        user.page
          .getByText('Looking for a stranger')
          .first()
          .or(connectedBadge(user.page))
          .or(user.page.getByText('Chat ended', { exact: true })),
      ).toBeVisible();
    }
  });

  test('spamming Next leaves the server and UI in a consistent state', async ({ browser }) => {
    const admin = await (await newTrackedContext(browser)).newPage();
    await loginAdmin(admin);
    const [a] = await pair(browser);
    const waiting = await openChat(browser);
    await start(waiting.page);
    const errors: string[] = [];
    a.page.on('pageerror', (error) => errors.push(String(error)));
    const next = a.page.getByRole('button', { name: 'Next', exact: true });
    for (let click = 0; click < 10; click += 1) {
      if (await next.isVisible()) {
        await next.click({ timeout: 1_000 }).catch(() => undefined);
      }
    }
    await expectConsistentServerState(admin);
    expect(errors).toEqual([]);
  });
});
