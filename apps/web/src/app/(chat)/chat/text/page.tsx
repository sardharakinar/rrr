import { TextChatView } from '@/components/chat/TextChatView';
import { privatePageMetadata } from '@/lib/seo/metadata';

export const metadata = privatePageMetadata('Text Chat');

export default function TextChatPage() {
  return <TextChatView />;
}
