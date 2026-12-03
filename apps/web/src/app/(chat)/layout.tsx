import { ChatHeader } from '@/components/chat/ChatHeader';

export default function ChatLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <ChatHeader />
      <main className="min-h-0 flex-1">{children}</main>
    </div>
  );
}
