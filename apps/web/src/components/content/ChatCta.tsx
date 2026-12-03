import { MessageSquare, Video } from 'lucide-react';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { appConfig } from '@/config/app.config';
import { routes } from '@/config/navigation.config';
import { cn } from '@/lib/utils/cn';

export function ChatCta({
  className,
  title = 'Ready to meet someone new?',
  description = 'Start a chat in one click. No sign-up needed.',
}: {
  className?: string;
  title?: string;
  description?: string;
}) {
  return (
    <aside
      aria-label="Start chatting"
      className={cn('rounded-3xl border border-border bg-linear-to-br from-card to-background p-8 text-center', className)}
    >
      <p className="text-xl font-bold text-foreground sm:text-2xl">{title}</p>
      <p className="mt-2 text-muted">{description}</p>
      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        <ButtonLink href={routes.videoChat} leftIcon={<Video className="h-4 w-4" />}>
          Start Video Chat
        </ButtonLink>
        <ButtonLink href={routes.textChat} variant="secondary" leftIcon={<MessageSquare className="h-4 w-4 text-accent" />}>
          Start Text Chat
        </ButtonLink>
      </div>
      <p className="mt-4 text-xs text-muted">For adults {appConfig.minimumAge}+ only.</p>
    </aside>
  );
}
