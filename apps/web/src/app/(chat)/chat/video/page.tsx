import { VideoChatView } from '@/components/video/VideoChatView';
import { privatePageMetadata } from '@/lib/seo/metadata';

export const metadata = privatePageMetadata('Video Chat');

export default function VideoChatPage() {
  return <VideoChatView />;
}
