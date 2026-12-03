import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { seoPages, type SeoPageKey } from '@/config/seo.config';

export function Breadcrumbs({ trail }: { trail: readonly SeoPageKey[] }) {
  const items: SeoPageKey[] = ['home', ...trail];
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-muted">
        {items.map((key, index) => {
          const page = seoPages[key];
          const isLast = index === items.length - 1;
          return (
            <li key={key} className="inline-flex items-center gap-1">
              {isLast ? (
                <span aria-current="page" className="text-foreground">
                  {page.label}
                </span>
              ) : (
                <>
                  <Link href={page.path} className="rounded hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent">
                    {page.label}
                  </Link>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
