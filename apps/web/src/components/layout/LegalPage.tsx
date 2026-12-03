import type { ReactNode } from 'react';
import { Breadcrumbs } from '@/components/content/Breadcrumbs';
import { JsonLd } from '@/components/seo/JsonLd';
import { Alert } from '@/components/ui/Alert';
import type { SeoPageKey } from '@/config/seo.config';
import { breadcrumbSchema } from '@/lib/seo/structured-data';
import { PageContainer } from './PageContainer';

export interface LegalSection {
  heading: string;
  body: ReactNode;
}

export function LegalPage({
  page,
  title,
  updated,
  intro,
  sections,
}: {
  page: SeoPageKey;
  title: string;
  updated: string;
  intro: ReactNode;
  sections: LegalSection[];
}) {
  return (
    <PageContainer size="md" className="py-14">
      <JsonLd data={breadcrumbSchema([page])} />
      <Breadcrumbs trail={[page]} />
      <h1 className="mt-6 text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-muted">Last updated: {updated}</p>
      <Alert tone="warning" className="mt-6">
        Draft template. This text must be reviewed by a qualified lawyer before public launch.
      </Alert>
      <div className="mt-8 text-muted">{intro}</div>
      <div className="mt-10 space-y-10">
        {sections.map((section, index) => (
          <section key={section.heading} aria-labelledby={`legal-${index}`}>
            <h2 id={`legal-${index}`} className="text-lg font-semibold text-foreground">
              {index + 1}. {section.heading}
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
              {section.body}
            </div>
          </section>
        ))}
      </div>
    </PageContainer>
  );
}
