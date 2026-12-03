import { expect, test } from '@playwright/test';
import { API_URL, WEB_URL } from './config';

test.describe('security headers and request protections', () => {
  test('web pages send security headers and hide the framework', async ({ request }) => {
    for (const path of ['/', '/chat/video', '/admin/login']) {
      const response = await request.get(`${WEB_URL}${path}`);
      const headers = response.headers();
      expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
      expect(headers['content-security-policy']).toContain("object-src 'none'");
      expect(headers['content-security-policy']).toContain(`connect-src 'self' http://localhost:4100 ws://localhost:4100`);
      expect(headers['content-security-policy']).not.toContain('unsafe-eval');
      expect(headers['x-frame-options']).toBe('DENY');
      expect(headers['x-content-type-options']).toBe('nosniff');
      expect(headers['permissions-policy']).toContain('camera=(self)');
      expect(headers['x-powered-by']).toBeUndefined();
    }
  });

  test('pages work under the Content Security Policy without violations', async ({ page }) => {
    const violations: string[] = [];
    page.on('console', (message) => {
      if (message.text().includes('Content Security Policy')) {
        violations.push(message.text());
      }
    });
    await page.goto('/');
    await page.goto('/chat/text');
    await expect(page.getByText('Connecting to the chat server')).toBeHidden({ timeout: 15_000 });
    await page.goto('/privacy-policy');
    await page.goto('/faq');
    expect(violations).toEqual([]);
  });

  test('the API sends helmet headers', async ({ request }) => {
    const response = await request.get(`${API_URL}/health`);
    expect(response.headers()['x-content-type-options']).toBe('nosniff');
    expect(response.headers()['x-powered-by']).toBeUndefined();
  });

  test('state-changing API calls from another origin are rejected', async ({ request }) => {
    const foreign = await request.post(`${API_URL}/auth/login`, {
      headers: { Origin: 'https://evil.example' },
      data: { email: 'a@b.co', password: 'whatever-123' },
    });
    expect(foreign.status()).toBe(403);
    const missing = await request.post(`${API_URL}/auth/guest`);
    expect(missing.status()).toBe(403);
  });

  test('admin API is not reachable without an admin session', async ({ request }) => {
    expect((await request.get(`${API_URL}/admin/live/snapshot`)).status()).toBe(401);
    expect((await request.get(`${API_URL}/admin/reports`)).status()).toBe(401);
  });

  test('the site cannot be framed by another page', async ({ page }) => {
    await page.setContent(`<iframe id="f" src="${WEB_URL}/"></iframe>`);
    await page.waitForTimeout(1500);
    const frame = page.frame({ url: `${WEB_URL}/` });
    const loaded = frame ? await frame.evaluate(() => document.body?.innerText.length ?? 0).catch(() => 0) : 0;
    expect(loaded).toBe(0);
  });
});
