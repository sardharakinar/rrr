import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { API_URL, E2E_ADMIN, WEB_URL } from './config';

let counter = 0;
const openContexts = new Set<BrowserContext>();

export function track(context: BrowserContext): BrowserContext {
  openContexts.add(context);
  context.on('close', () => openContexts.delete(context));
  return context;
}

export async function closeTrackedContexts(): Promise<void> {
  await Promise.all([...openContexts].map((context) => context.close().catch(() => undefined)));
  openContexts.clear();
}

export async function newTrackedContext(browser: Browser, options: Parameters<Browser['newContext']>[0] = {}): Promise<BrowserContext> {
  return track(await browser.newContext({ permissions: ['camera', 'microphone'], viewport: { width: 1280, height: 860 }, ...options }));
}

export function unique(prefix: string): string {
  counter += 1;
  return `${prefix}${Date.now().toString(36)}${counter}`;
}

export interface UserSession {
  context: BrowserContext;
  page: Page;
}

export async function openChat(browser: Browser, mode: 'text' | 'video' = 'text', options: { context?: BrowserContext } = {}): Promise<UserSession> {
  const context = options.context ?? (await newTrackedContext(browser));
  const page = await context.newPage();
  await page.goto(`/chat/${mode}`);
  await expect(page.getByText('Connecting to the chat server')).toBeHidden({ timeout: 15_000 });
  if (mode === 'video') {
    const allow = page.getByRole('button', { name: 'Allow camera & mic' });
    if (await allow.isVisible()) {
      await allow.click();
    }
    await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeEnabled({ timeout: 15_000 });
  }
  return { context, page };
}

export async function start(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  const confirm = page.getByRole('button', { name: 'Yes, I am 18+' });
  if (await confirm.isVisible()) {
    await confirm.click();
  }
}

export function connectedBadge(page: Page) {
  return page.getByText('Connected', { exact: true }).first();
}

export async function pair(browser: Browser, mode: 'text' | 'video' = 'text'): Promise<[UserSession, UserSession]> {
  const a = await openChat(browser, mode);
  const b = await openChat(browser, mode);
  await start(a.page);
  await expect(a.page.getByText('Looking for a stranger').first().or(connectedBadge(a.page))).toBeVisible();
  await start(b.page);
  await expect(connectedBadge(a.page)).toBeVisible({ timeout: 10_000 });
  await expect(connectedBadge(b.page)).toBeVisible({ timeout: 10_000 });
  await a.page.waitForTimeout(600);
  return [a, b];
}

export function messageBox(page: Page) {
  return page.locator('#chat-message');
}

export async function register(
  page: Page,
  overrides: Partial<{ username: string; email: string; password: string }> = {},
  options: { expectSuccess?: boolean } = {},
) {
  const username = overrides.username ?? unique('e2e_');
  const email = overrides.email ?? `${username}@example.com`;
  const password = overrides.password ?? 'e2e-password-123';
  await page.goto('/register');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByLabel('I am 18 or older').check();
  await page.getByRole('button', { name: 'Create account' }).click();
  if (options.expectSuccess !== false) {
    await expect(page).toHaveURL(`${WEB_URL}/`);
  }
  return { username, email, password };
}

export async function loginAdmin(page: Page): Promise<void> {
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill(E2E_ADMIN.email);
  await page.getByLabel('Password', { exact: true }).fill(E2E_ADMIN.password);
  await page.getByRole('button', { name: 'Sign in to dashboard' }).click();
  await expect(page).toHaveURL(`${WEB_URL}/admin`);
}

export async function adminSnapshot(context: BrowserContext) {
  const response = await context.request.get(`${API_URL}/admin/live/snapshot`);
  expect(response.ok()).toBe(true);
  const body = (await response.json()) as { data: { totals: Record<string, number>; connections: unknown[] } };
  return body.data;
}

export const PLAYING = (label: string) => {
  const video = document.querySelector(`video[aria-label="${label}"]`) as HTMLVideoElement | null;
  return !!video && video.readyState >= 2 && video.videoWidth > 0 && !video.paused;
};
