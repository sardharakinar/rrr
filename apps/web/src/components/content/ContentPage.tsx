import type { ReactNode } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { JsonLd } from '@/components/seo/JsonLd';
import type { SeoPageKey } from '@/config/seo.config';
import { breadcrumbSchema, type JsonLdObject } from '@/lib/seo/structured-data';
import { Breadcrumbs } from './Breadcrumbs';
import { ChatCta } from './ChatCta';
import { RelatedLinks } from './RelatedLinks';

export function ContentPage({
  page,
  heading,
  intro,
  children,
  related,
  cta = true,
  structuredData = [],
}: {
  page: SeoPageKey;
  heading: string;
  intro: ReactNode;
  children: ReactNode;
  related: readonly SeoPageKey[];
  cta?: boolean;
  structuredData?: JsonLdObject[];
}) {
  return (
    <>
      <JsonLd data={[breadcrumbSchema([page]), ...structuredData]} />
      <PageContainer size="md" className="py-12 sm:py-16">
        <Breadcrumbs trail={[page]} />
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight sm:text-5xl">{heading}</h1>
        <div className="mt-5 space-y-4 text-base leading-relaxed text-muted sm:text-lg">{intro}</div>
        <div className="mt-12 space-y-12">{children}</div>
        {cta && <ChatCta className="mt-14" />}
        <RelatedLinks pages={related} className="mt-14" />
      </PageContainer>
    </>
  );
}

export function ContentSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-2xl font-bold tracking-tight">
        {title}
      </h2>
      <div className="mt-4 space-y-4 leading-relaxed text-muted [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-2 [&_li]:ml-5 [&_ol>li]:list-decimal [&_strong]:text-foreground [&_ul>li]:list-disc [&_ul]:space-y-2 [&_ol]:space-y-2">
        {children}
      </div>
    </section>
  );
}

export function ContentSubsection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      {children}
    </div>
  );
}
