import Link from 'next/link';
import { appConfig } from '@/config/app.config';
import { footerNav, prefetchFor } from '@/config/navigation.config';
import { Logo } from '@/components/ui/Logo';

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-sm text-sm text-muted">
            Free random video chat and text chat for adults {appConfig.minimumAge}+. Be kind, stay safe, and report
            anyone who breaks the rules.
          </p>
        </div>
        {footerNav.map((group) => (
          <nav key={group.heading} aria-label={`Footer: ${group.heading}`}>
            <p className="text-sm font-semibold text-foreground">{group.heading}</p>
            <ul className="mt-3 space-y-2 text-sm">
              {group.items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={prefetchFor(item.href)}
                    className="text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-border/60 py-4 text-center text-xs text-muted">
        © {appConfig.name}. Chats are never stored.
      </div>
    </footer>
  );
}
