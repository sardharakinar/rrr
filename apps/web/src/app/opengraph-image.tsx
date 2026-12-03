import { seoConfig } from '@/config/seo.config';
import { socialImageResponse } from '@/lib/seo/brand-images';

export const alt = seoConfig.socialImage.alt;
export const size = { width: seoConfig.socialImage.width, height: seoConfig.socialImage.height };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return socialImageResponse();
}
