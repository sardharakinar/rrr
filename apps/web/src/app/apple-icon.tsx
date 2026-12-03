import { brandIconResponse } from '@/lib/seo/brand-images';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return brandIconResponse(size.width);
}
