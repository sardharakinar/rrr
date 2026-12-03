import { Home } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Logo } from '@/components/ui/Logo';
import { routes } from '@/config/navigation.config';
import { seoPages, type SeoPageKey } from '@/config/seo.config';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false, follow: true },
};

const suggestions: SeoPageKey[] = ['randomVideoChat', 'randomTextChat', 'howItWorks', 'faq'];

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo />
      <p className="bg-linear-to-r from-secondary to-accent bg-clip-text text-7xl font-extrabold text-transparent">404</p>
      <div>
        <h1 className="text-xl font-semibold">This page wandered off</h1>
        <p className="mt-2 text-sm text-muted">The page you are looking for does not exist or has moved.</p>
      </div>
      <ButtonLink href={routes.home} leftIcon={<Home className="h-4 w-4" />}>
        Back to home
      </ButtonLink>
      <nav aria-label="Popular pages">
        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
          {suggestions.map((key) => (
            <li key={key}>
              <Link href={seoPages[key].path} className="text-accent underline underline-offset-2">
                {seoPages[key].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
