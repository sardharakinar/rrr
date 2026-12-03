import type { MetadataRoute } from 'next';
import { absoluteUrl, crawlerDisallowedPaths } from '@/config/seo.config';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: [...crawlerDisallowedPaths] }],
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
