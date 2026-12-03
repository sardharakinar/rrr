import { absoluteUrl, seoConfig, seoPages, type SeoPageKey } from '@/config/seo.config';
import type { FaqItem } from '@/content/faq';

export type JsonLdObject = { '@context': 'https://schema.org'; '@type': string } & Record<string, unknown>;

const websiteId = `${absoluteUrl('/')}#website`;
const organizationId = `${absoluteUrl('/')}#organization`;

export function websiteSchema(): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': websiteId,
    name: seoConfig.siteName,
    url: absoluteUrl('/'),
    description: seoConfig.defaultDescription,
    inLanguage: seoConfig.locale.htmlLang,
    publisher: { '@id': organizationId },
  };
}

export function organizationSchema(): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': organizationId,
    name: seoConfig.siteName,
    url: absoluteUrl('/'),
    logo: absoluteUrl('/apple-icon'),
  };
}

export function webApplicationSchema(): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: seoConfig.siteName,
    url: absoluteUrl('/'),
    description: seoConfig.defaultDescription,
    applicationCategory: 'CommunicationApplication',
    operatingSystem: 'Any (runs in a web browser)',
    browserRequirements: 'Requires a browser with JavaScript. Video chat requires WebRTC, a camera and a microphone.',
    isAccessibleForFree: true,
    inLanguage: seoConfig.locale.htmlLang,
    publisher: { '@id': organizationId },
  };
}

export function breadcrumbSchema(trail: readonly SeoPageKey[]): JsonLdObject {
  const items: SeoPageKey[] = ['home', ...trail];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((key, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: seoPages[key].label,
      item: absoluteUrl(seoPages[key].path),
    })),
  };
}

export function faqSchema(items: readonly FaqItem[]): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

const LESS_THAN = '<';
const ESCAPED_LESS_THAN = `${String.fromCharCode(92)}u003c`;

export function serialiseJsonLd(data: JsonLdObject | JsonLdObject[]): string {
  return JSON.stringify(data).split(LESS_THAN).join(ESCAPED_LESS_THAN);
}
