import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { seoPages, type SeoPageKey } from '@/config/seo.config';

export function RelatedLinks({ pages, className }: { pages: readonly SeoPageKey[]; className?: string }) {
  if (pages.length === 0) {
    return null;
  }
  return (
    <nav aria-labelledby="related-heading" className={className}>
      <h2 id="related-heading" className="text-lg font-semibold">
        Related pages
      </h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {pages.map((key) => {
          const page = seoPages[key];
          return (
            <li key={key}>
              <Link
                href={page.path}
                className="group flex h-full items-start justify-between gap-3 rounded-2xl border border-border bg-card/50 p-4 transition-colors hover:border-secondary hover:bg-card focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span>
                  <span className="block font-medium text-foreground">{page.label}</span>
                  <span className="mt-1 block text-sm text-muted">{page.description}</span>
                </span>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
