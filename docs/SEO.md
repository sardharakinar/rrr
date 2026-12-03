# SEO

How search engine optimisation works in the web app, how to add a page, and how to monitor results after launch.

## Configuration

Everything SEO-related comes from one file: `apps/web/src/config/seo.config.ts`.

| Setting | Source |
|---------|--------|
| Site name | `appConfig.name` |
| Production domain | `NEXT_PUBLIC_SITE_URL` (required for production builds; the build fails without it) |
| Default title, description, keywords | `seoConfig` |
| Social image size and alt text | `seoConfig.socialImage` |
| Twitter/X card type | `seoConfig.twitter` |
| Language and future locales | `seoConfig.locale` |
| Contact email (Contact page only) | `NEXT_PUBLIC_CONTACT_EMAIL` (optional; the section is hidden when empty) |
| Google Search Console verification | `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` (optional) |
| Public pages: title, description, keywords, breadcrumb label | `seoPages` |
| Paths blocked in robots.txt | `crawlerDisallowedPaths` |

All `NEXT_PUBLIC_*` values are baked in at build time: **rebuild the web app after changing them.** In development, the site URL defaults to `http://localhost:3000`.

Helpers in `apps/web/src/lib/seo/`:

- `metadata.ts`: `rootMetadata()`, `pageMetadata(key)` (canonical, Open Graph, Twitter/X, hreflang when there are several locales) and `privatePageMetadata(title)` (noindex).
- `structured-data.ts`: Schema.org builders.
- `brand-images.tsx`: the social image and icons, drawn from the theme colours.

## Pages and target keywords

| Page | Primary keyword | Secondary keywords |
|------|-----------------|--------------------|
| `/` | random video chat | online stranger chat, random text chat, meet new people online |
| `/random-video-chat` | free random video chat | video chat with strangers, free video chat |
| `/random-text-chat` | random text chat | anonymous text chat, online stranger chat |
| `/talk-to-strangers` | talk to strangers online | meet new people online, online stranger chat |
| `/how-it-works` | how random video chat works | start a random text chat, camera and microphone permissions |
| `/safety` | video chat safety | safe stranger chat, online chat safety tips |
| `/faq` | random video chat FAQ | stranger chat privacy |
| `/about` | about the service | private random chat |
| `/contact` | contact | report a user |
| `/privacy-policy` | privacy policy | |
| `/terms` | terms and conditions | |

Each page has a unique title and description, one H1, H2/H3 sections, breadcrumbs (except the homepage), related links, a canonical URL, Open Graph and Twitter/X tags, and a 1200×630 social image. The keywords are used in natural sentences only.

The homepage and `/random-video-chat` both target "random video chat". To avoid competing with each other, the homepage covers the whole service, while `/random-video-chat` covers the video experience in depth ("free", "with strangers", requirements and privacy).

## Indexing rules

| Route | Sitemap | robots.txt | Indexing |
|-------|---------|------------|----------|
| The 11 public pages above | Yes | Allowed | Indexable |
| `/chat/text`, `/chat/video`, `/login`, `/register`, `/status` | No | Allowed | `noindex` (meta tag + `X-Robots-Tag`) |
| `/profile`, `/admin/*` | No | Disallowed | `noindex, nofollow` (meta tag + `X-Robots-Tag`) |
| `/api/` on the web host | No | Disallowed | No content |
| The API host (`api.example.com`) | No | n/a | `X-Robots-Tag: noindex, nofollow` on every response |
| Unknown URLs | No | n/a | HTTP 404 page with `noindex` and links to popular pages |

`/chat/*` is deliberately **not** blocked in robots.txt. Those pages are linked from every public page, and a URL blocked by robots.txt can still be listed in Google with no description, because Google cannot see its `noindex`. Leaving them crawlable lets Google read the `noindex` and drop them. There are no per-session chat URLs; chats never get their own address.

Redirects: `/privacy` → `/privacy-policy` (308 permanent), and trailing slashes → no slash (308, Next.js default). Redirect `www` to the bare domain (or the reverse) in nginx if you serve both.

## Structured data

| Page | Types |
|------|-------|
| `/` | `WebSite`, `Organization` (name, URL, logo only), `WebApplication` (`isAccessibleForFree`) |
| Every other public page | `BreadcrumbList` matching the visible breadcrumbs |
| `/faq` | `FAQPage`, generated from the same data as the visible questions |

There are no ratings, reviews, prices, addresses, awards or statistics. An E2E test fails if any of these keys appear.

Two expected limitations:

- `WebApplication` without ratings is valid Schema.org but **not eligible for a Google rich result**. That is intentional.
- Google shows FAQ rich results only for well-known government and health sites. The `FAQPage` markup is valid and harmless, but **do not expect FAQ snippets**.

## Adding a public page

1. Add the route to `routes` in `navigation.config.ts`.
2. Add an entry to `seoPages` in `seo.config.ts`. The sitemap updates automatically.
3. Create the page with `export const metadata = pageMetadata('<key>')` and the `ContentPage` component.
4. Link to it from related pages and, if appropriate, `footerNav`.
5. Add the path to `PUBLIC_PAGES` in `e2e/seo.spec.ts` and `e2e/mobile.spec.ts`.

A private page uses `privatePageMetadata(title)` instead. Add its path to the `X-Robots-Tag` lists in `next.config.ts`.

## International SEO

The `<html lang>` value and `og:locale` come from `seoConfig.locale`. `pageMetadata` adds `hreflang` alternates (plus `x-default`) only when `seoConfig.locale.supported` has more than one language, using `/<locale>/<path>` URLs. Do not add a language until its pages are genuinely translated, and do not create per-country pages with the same content.

## Performance

Public pages are static HTML generated at build time, so all their content is in the first response. Measured on the production build with Playwright on an emulated Pixel 7, 4× CPU slowdown and a ~1.6 Mbps / 150 ms network:

| Metric | Result | Google "good" threshold |
|--------|--------|-------------------------|
| LCP | 0.88–1.06 s | ≤ 2.5 s |
| CLS | 0–0.029 | ≤ 0.1 |
| Total blocking time (lab stand-in for INP) | 36–301 ms | — |

These are lab numbers from a local machine. Real-user Core Web Vitals appear in Search Console after launch.

Chat and video code is never downloaded on public pages: links to `/chat/*` and `/status` (which use Socket.IO and WebRTC) are not prefetched (`prefetchFor` in `navigation.config.ts`). An E2E test fails if a public page downloads `engine.io` or `RTCPeerConnection` code or opens a WebSocket. Fonts are self-hosted by `next/font` with `display: swap`. There are no raster images on public pages.

## Monitoring after launch

These need the live site; none of them can be done locally.

### Google Search Console

1. Add a **Domain** property for your domain (DNS TXT verification), or a **URL prefix** property and set `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` to the `content` value of Google's HTML tag, then rebuild.
2. Submit `https://<your-domain>/sitemap.xml` under Sitemaps.
3. Use **URL Inspection** on the homepage and `/random-video-chat` and request indexing.
4. After a few weeks, check **Pages** (indexed and excluded; `/chat/*` should show as "Excluded by noindex"), **Core Web Vitals** and **Performance** (queries per page).

### Google Rich Results Test and Schema Markup Validator

Test `/`, `/faq` and `/random-video-chat` at <https://search.google.com/test/rich-results> and <https://validator.schema.org>. Expect breadcrumbs to be detected. Expect no errors; warnings about the missing `aggregateRating` or `offers` are expected and should not be "fixed" with invented data.

### PageSpeed Insights

Run <https://pagespeed.web.dev> on `/` and two content pages, mobile and desktop. The field data section fills in once Chrome has enough real visits.

### Google Analytics 4: not installed

Analytics is **not** included, and that is deliberate. The privacy policy currently says "We do not use advertising or tracking cookies at this time", and GA4 sets cookies. If you decide to add it:

1. Update the privacy policy and add a consent banner (required for visitors from the EU/UK and some other regions). Load GA only after consent, using Google Consent Mode.
2. Load the tag only on public pages: never on `/chat/*`, `/admin/*`, `/profile` or `/login`, so chat activity is never tracked.
3. Allow `https://www.googletagmanager.com` in `script-src` and `https://*.google-analytics.com` in `connect-src` and `img-src` in the CSP (`next.config.ts`).
4. Do not send user IDs, usernames, emails or chat data as events or parameters.

A cookieless, self-hosted analytics tool is a simpler alternative that may not need a consent banner. Check the rules that apply to you.

## Verification

- `e2e/seo.spec.ts` (Playwright, run with `npm run e2e`) checks the following with JavaScript **disabled**, so everything is verified in the initial HTML:
  - every public page: metadata, canonical, Open Graph and Twitter/X tags, social images, one H1, no skipped heading levels, content length, footer links and JSON-LD;
  - uniqueness of titles and descriptions;
  - robots.txt and the sitemap;
  - the FAQ markup matching the visible questions and answers;
  - `noindex` on 9 private routes;
  - the 404 page and the redirects;
  - the contact email;
  - no chat code on public pages.
- `npm run verify:deploy` (in `apps/server`) checks the live site: the canonical, robots.txt and sitemap must use the real domain (it fails on `localhost`), and private pages and the API must send `noindex`.
- axe (WCAG 2.1 AA + best practice) on all public pages and the 404 page: 0 violations.
