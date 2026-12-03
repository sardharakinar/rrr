import { expect, test, type Browser, type Page } from '@playwright/test';
import { CONTACT_EMAIL, WEB_URL } from './config';

const PUBLIC_PAGES = [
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
];

const PRIVATE_PAGES: { path: string; header: string }[] = [
  { path: '/chat/text', header: 'noindex' },
  { path: '/chat/video', header: 'noindex' },
  { path: '/login', header: 'noindex' },
  { path: '/register', header: 'noindex' },
  { path: '/status', header: 'noindex' },
  { path: '/profile', header: 'noindex, nofollow' },
  { path: '/admin/login', header: 'noindex, nofollow' },
  { path: '/admin', header: 'noindex, nofollow' },
  { path: '/admin/reports', header: 'noindex, nofollow' },
];

const FORBIDDEN_SCHEMA_KEYS = ['aggregateRating', 'review', 'offers', 'award', 'address', 'telephone'];

type JsonLd = Record<string, unknown>;

function absolute(path: string): string {
  return path === '/' ? `${WEB_URL}/` : `${WEB_URL}${path}`;
}

async function openWithoutJavaScript(browser: Browser, path: string): Promise<{ page: Page; close: () => Promise<void>; headers: Record<string, string>; status: number }> {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: WEB_URL });
  const page = await context.newPage();
  const response = await page.goto(path);
  if (!response) {
    throw new Error(`No response for ${path}`);
  }
  return { page, close: () => context.close(), headers: response.headers(), status: response.status() };
}

async function meta(page: Page, selector: string): Promise<string | null> {
  const element = page.locator(selector);
  if ((await element.count()) === 0) {
    return null;
  }
  return element.first().getAttribute('content');
}

async function jsonLd(page: Page): Promise<JsonLd[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.flatMap((text) => {
    const parsed: unknown = JSON.parse(text);
    return (Array.isArray(parsed) ? parsed : [parsed]) as JsonLd[];
  });
}

function collectUrls(value: unknown, found: string[] = []): string[] {
  if (typeof value === 'string' && /^https?:/.test(value)) {
    found.push(value);
  } else if (Array.isArray(value)) {
    value.forEach((item) => collectUrls(item, found));
  } else if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, item]) => {
      if (key !== '@context') {
        collectUrls(item, found);
      }
    });
  }
  return found;
}

function collectKeys(value: unknown, found: Set<string> = new Set()): Set<string> {
  if (Array.isArray(value)) {
    value.forEach((item) => collectKeys(item, found));
  } else if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, item]) => {
      found.add(key);
      collectKeys(item, found);
    });
  }
  return found;
}

test.describe('SEO', () => {
  test('robots.txt allows public pages, blocks private areas and points to the sitemap', async ({ request }) => {
    const response = await request.get('/robots.txt');
    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body).toContain('User-Agent: *');
    expect(body).toContain('Allow: /');
    expect(body).toContain('Disallow: /admin');
    expect(body).toContain('Disallow: /api/');
    expect(body).toContain('Disallow: /profile');
    expect(body).toContain(`Sitemap: ${WEB_URL}/sitemap.xml`);
    expect(body).not.toContain('localhost:3000');
  });

  test('the sitemap lists exactly the public pages', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('xml');
    const body = await response.text();
    expect(body).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    const urls = body
      .split('<loc>')
      .slice(1)
      .map((chunk) => chunk.split('</loc>')[0]);
    expect([...urls].sort()).toEqual(PUBLIC_PAGES.map(absolute).sort());
    for (const url of urls) {
      const page = await request.get(url, { maxRedirects: 0 });
      expect(page.status(), url).toBe(200);
    }
  });

  for (const path of PUBLIC_PAGES) {
    test(`${path} has complete metadata and content in the initial HTML`, async ({ browser, request }) => {
      const { page, close, headers, status } = await openWithoutJavaScript(browser, path);
      try {
        expect(status).toBe(200);
        expect(headers['x-robots-tag']).toBeUndefined();
        await expect(page.locator('html')).toHaveAttribute('lang', 'en');
        expect(await meta(page, 'meta[name="robots"]')).toBeNull();

        const title = await page.title();
        expect(title.length).toBeGreaterThan(10);
        expect(title.length).toBeLessThanOrEqual(65);
        const description = await meta(page, 'meta[name="description"]');
        expect(description?.length ?? 0).toBeGreaterThanOrEqual(70);
        expect(description?.length ?? 0).toBeLessThanOrEqual(160);

        const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
        expect(new URL(canonical ?? '').toString()).toBe(absolute(path));

        expect(await meta(page, 'meta[property="og:title"]')).toBe(title);
        expect(await meta(page, 'meta[property="og:description"]')).toBe(description);
        expect(new URL((await meta(page, 'meta[property="og:url"]')) ?? '').toString()).toBe(absolute(path));
        expect(await meta(page, 'meta[property="og:type"]')).toBe('website');
        expect(await meta(page, 'meta[property="og:site_name"]')).toBe('Stranger Chat');
        expect(await meta(page, 'meta[property="og:image:alt"]')).toBeTruthy();
        expect(await meta(page, 'meta[name="twitter:card"]')).toBe('summary_large_image');
        expect(await meta(page, 'meta[name="twitter:title"]')).toBe(title);
        expect(await meta(page, 'meta[name="twitter:description"]')).toBe(description);

        for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
          const imageUrl = (await meta(page, selector)) ?? '';
          expect(imageUrl.startsWith(`${WEB_URL}/`), selector).toBe(true);
          const image = await request.get(imageUrl);
          expect(image.status()).toBe(200);
          expect(image.headers()['content-type']).toBe('image/png');
        }

        await expect(page.locator('h1')).toHaveCount(1);
        const levels = await page
          .locator('main')
          .locator('h1, h2, h3, h4, h5, h6')
          .evaluateAll((nodes) => nodes.map((node) => Number(node.tagName.slice(1))));
        expect(levels[0]).toBe(1);
        levels.forEach((level, index) => {
          if (index > 0) {
            expect(level, `heading ${index} on ${path}`).toBeLessThanOrEqual(levels[index - 1] + 1);
          }
        });
        expect((await page.locator('main').innerText()).length).toBeGreaterThan(path === '/contact' ? 600 : 1200);

        const footerLinks = await page.locator('footer a[href^="/"]').count();
        expect(footerLinks).toBeGreaterThanOrEqual(11);

        const data = await jsonLd(page);
        for (const item of data) {
          expect(item['@context']).toBe('https://schema.org');
          expect(typeof item['@type']).toBe('string');
          for (const url of collectUrls(item)) {
            expect(url.startsWith(`${WEB_URL}/`), url).toBe(true);
          }
          for (const key of FORBIDDEN_SCHEMA_KEYS) {
            expect(collectKeys(item).has(key), key).toBe(false);
          }
        }
        const types = data.map((item) => item['@type']);
        if (path === '/') {
          expect(types).toEqual(expect.arrayContaining(['WebSite', 'Organization', 'WebApplication']));
          expect(types).not.toContain('FAQPage');
        } else {
          const breadcrumb = data.find((item) => item['@type'] === 'BreadcrumbList');
          const items = (breadcrumb?.itemListElement ?? []) as { item: string; name: string; position: number }[];
          expect(items.map((item) => item.position)).toEqual([1, 2]);
          expect(new URL(items[1].item).toString()).toBe(absolute(path));
          await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(items[1].name);
        }
      } finally {
        await close();
      }
    });
  }

  test('titles and descriptions are unique across public pages', async ({ browser }) => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const path of PUBLIC_PAGES) {
      const { page, close } = await openWithoutJavaScript(browser, path);
      titles.add(await page.title());
      descriptions.add((await meta(page, 'meta[name="description"]')) ?? '');
      await close();
    }
    expect(titles.size).toBe(PUBLIC_PAGES.length);
    expect(descriptions.size).toBe(PUBLIC_PAGES.length);
  });

  test('the FAQ structured data matches the visible questions and answers', async ({ browser }) => {
    const { page, close } = await openWithoutJavaScript(browser, '/faq');
    try {
      const faq = (await jsonLd(page)).find((item) => item['@type'] === 'FAQPage');
      const entries = (faq?.mainEntity ?? []) as { name: string; acceptedAnswer: { text: string } }[];
      const visibleQuestions = await page.locator('main details summary').allInnerTexts();
      expect(entries.length).toBeGreaterThan(5);
      expect(entries.map((entry) => entry.name)).toEqual(visibleQuestions.map((text) => text.trim()));
      const visibleAnswers = await page.locator('main details > p').allTextContents();
      expect(entries.map((entry) => entry.acceptedAnswer.text)).toEqual(visibleAnswers);
    } finally {
      await close();
    }
  });

  for (const { path, header } of PRIVATE_PAGES) {
    test(`${path} is not indexable`, async ({ browser }) => {
      const { page, close, headers } = await openWithoutJavaScript(browser, path);
      try {
        expect(headers['x-robots-tag']).toBe(header);
        expect(await meta(page, 'meta[name="robots"]')).toContain('noindex');
        await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
      } finally {
        await close();
      }
    });
  }

  test('unknown pages return 404 with noindex and helpful links', async ({ browser }) => {
    const { page, close, status } = await openWithoutJavaScript(browser, '/this-page-does-not-exist');
    try {
      expect(status).toBe(404);
      expect(await meta(page, 'meta[name="robots"]')).toContain('noindex');
      expect(await page.title()).toBe('Page not found | Stranger Chat');
      await expect(page.getByRole('navigation', { name: 'Popular pages' }).getByRole('link')).toHaveCount(4);
    } finally {
      await close();
    }
  });

  test('old and trailing-slash URLs redirect permanently', async ({ request }) => {
    const privacy = await request.get('/privacy', { maxRedirects: 0 });
    expect(privacy.status()).toBe(308);
    expect(privacy.headers()['location']).toBe('/privacy-policy');
    const slash = await request.get('/about/', { maxRedirects: 0 });
    expect(slash.status()).toBe(308);
    expect(slash.headers()['location']).toBe('/about');
  });

  test('the contact page shows the configured email address', async ({ page }) => {
    await page.goto('/contact');
    await expect(page.getByRole('link', { name: CONTACT_EMAIL })).toHaveAttribute('href', `mailto:${CONTACT_EMAIL}`);
  });

  test('public pages do not download chat or video code', async ({ page }) => {
    const sockets: string[] = [];
    const chatCode: string[] = [];
    page.on('websocket', (socket) => sockets.push(socket.url()));
    page.on('response', async (response) => {
      if (response.request().resourceType() !== 'script') {
        return;
      }
      const body = await response.text().catch(() => '');
      if (body.includes('engine.io') || body.includes('RTCPeerConnection')) {
        chatCode.push(`${page.url()} -> ${response.url()}`);
      }
    });
    for (const path of PUBLIC_PAGES) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.mouse.wheel(0, 4000);
      await page.waitForTimeout(1500);
    }
    expect(sockets).toEqual([]);
    expect(chatCode).toEqual([]);
  });
});
