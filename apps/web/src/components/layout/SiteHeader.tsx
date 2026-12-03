'use client';

import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { mainNav } from '@/config/navigation.config';
import { Logo } from '@/components/ui/Logo';
import { AuthNav } from './AuthNav';
import { NavLink } from './NavLink';

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {mainNav.map((item) => (
            <NavLink key={item.href} item={item} />
          ))}
        </nav>

        <div className="hidden md:block">
          <AuthNav layout="desktop" />
        </div>

        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-lg text-muted hover:bg-card hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent md:hidden"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <nav id="mobile-menu" aria-label="Mobile" className="border-t border-border bg-background px-4 pb-5 pt-3 md:hidden">
          <div className="flex flex-col gap-1">
            {mainNav.map((item) => (
              <NavLink key={item.href} item={item} variant="mobile" onNavigate={closeMenu} />
            ))}
          </div>
          <AuthNav layout="mobile" onNavigate={closeMenu} />
        </nav>
      )}
    </header>
  );
}
