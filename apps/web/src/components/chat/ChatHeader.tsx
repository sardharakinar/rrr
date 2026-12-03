'use client';

import { Logo } from '@/components/ui/Logo';
import { mainNav } from '@/config/navigation.config';
import { NavLink } from '@/components/layout/NavLink';

export function ChatHeader() {
  return (
    <header className="border-b border-border/60 bg-background/80 backdrop-blur-lg">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-3 sm:px-6">
        <Logo compact />
        <nav aria-label="Chat mode" className="flex items-center gap-1">
          {mainNav.map((item) => (
            <NavLink key={item.href} item={item} />
          ))}
        </nav>
      </div>
    </header>
  );
}
