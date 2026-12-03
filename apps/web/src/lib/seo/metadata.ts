import type { Metadata } from 'next';
import { absoluteUrl, seoConfig, seoPages, type SeoPage, type SeoPageKey } from '@/config/seo.config';

function localisedPath(locale: string, path: string): string {
  if (locale === seoConfig.locale.htmlLang) {
    return path;
  }
  return path === '/' ? `/${locale}` : `/${locale}${path}`;
}

function languageAlternates(path: string): Record<string, string> | undefined {
  const locales: readonly string[] = seoConfig.locale.supported;
  if (locales.length < 2) {
    return undefined;
  }
  return {
    ...Object.fromEntries(locales.map((locale) => [locale, absoluteUrl(localisedPath(locale, path))])),
    'x-default': absoluteUrl(path),
  };
}

const socialImage = {
  width: seoConfig.socialImage.width,
  height: seoConfig.socialImage.height,
  alt: seoConfig.socialImage.alt,
  type: 'image/png',
};

const openGraphImages = [{ url: '/opengraph-image', ...socialImage }];
const twitterImages = [{ url: '/twitter-image', ...socialImage }];

export function rootMetadata(): Metadata {
  return {
    metadataBase: new URL(seoConfig.siteUrl),
    title: {
      default: seoConfig.defaultTitle,
      template: seoConfig.titleTemplate,
    },
    description: seoConfig.defaultDescription,
    keywords: [...seoConfig.defaultKeywords],
    applicationName: seoConfig.siteName,
    openGraph: {
      type: 'website',
      siteName: seoConfig.siteName,
      locale: seoConfig.locale.openGraph,
      title: seoConfig.defaultTitle,
      description: seoConfig.defaultDescription,
    },
    twitter: {
      card: seoConfig.twitter.card,
      title: seoConfig.defaultTitle,
      description: seoConfig.defaultDescription,
    },
    formatDetection: { telephone: false, email: false, address: false },
    ...(seoConfig.googleSiteVerification ? { verification: { google: seoConfig.googleSiteVerification } } : {}),
  };
}

export function pageMetadata(key: SeoPageKey): Metadata {
  const page: SeoPage = seoPages[key];
  const url = absoluteUrl(page.path);
  const socialTitle = page.absoluteTitle ? page.title : `${page.title} | ${seoConfig.siteName}`;
  const languages = languageAlternates(page.path);

  return {
    title: page.absoluteTitle ? { absolute: page.title } : page.title,
    description: page.description,
    keywords: [...page.keywords],
    alternates: { canonical: url, ...(languages ? { languages } : {}) },
    openGraph: {
      type: 'website',
      url,
      siteName: seoConfig.siteName,
      locale: seoConfig.locale.openGraph,
      title: socialTitle,
      description: page.description,
      images: openGraphImages,
    },
    twitter: {
      card: seoConfig.twitter.card,
      title: socialTitle,
      description: page.description,
      images: twitterImages,
    },
  };
}

export function privatePageMetadata(title: string, { follow = true }: { follow?: boolean } = {}): Metadata {
  return {
    title,
    robots: { index: false, follow, googleBot: { index: false, follow } },
  };
}
