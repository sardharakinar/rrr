import type { MetadataRoute } from 'next';
import { absoluteUrl, indexablePageKeys, seoPages } from '@/config/seo.config';

export default function sitemap(): MetadataRoute.Sitemap {
  return indexablePageKeys.map((key) => ({ url: absoluteUrl(seoPages[key].path) }));
}
