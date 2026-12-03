import { ContentPage, ContentSection } from '@/components/content/ContentPage';
import { FaqList } from '@/components/content/FaqList';
import { allFaqItems, faqGroups } from '@/content/faq';
import { pageMetadata } from '@/lib/seo/metadata';
import { faqSchema } from '@/lib/seo/structured-data';

export const metadata = pageMetadata('faq');

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export default function FaqPage() {
  return (
    <ContentPage
      page="faq"
      heading="Frequently asked questions"
      intro={<p>Quick answers about how random chat works, what you need, and how your privacy is protected.</p>}
      related={['howItWorks', 'safety', 'privacy', 'contact']}
      structuredData={[faqSchema(allFaqItems)]}
    >
      {faqGroups.map((group) => (
        <ContentSection key={group.heading} id={slug(group.heading)} title={group.heading}>
          <FaqList items={group.items} />
        </ContentSection>
      ))}
    </ContentPage>
  );
}
