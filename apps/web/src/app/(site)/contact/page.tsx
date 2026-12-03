import Link from 'next/link';
import { ContentPage, ContentSection, ContentSubsection } from '@/components/content/ContentPage';
import { routes } from '@/config/navigation.config';
import { seoConfig } from '@/config/seo.config';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata = pageMetadata('contact');

export default function ContactPage() {
  const email = seoConfig.contactEmail;
  return (
    <ContentPage
      page="contact"
      heading="Contact us"
      intro={<p>The fastest way to get help depends on what you need. Start with the option that fits below.</p>}
      related={['faq', 'safety', 'privacy', 'terms']}
      cta={false}
    >
      <ContentSection id="report" title="Report a user">
        <p>
          To report someone you met in a chat, use the <strong>Report</strong> button during the chat or straight after it
          ends. This sends the report directly to the moderation team, so it is quicker than writing to us. See{' '}
          <Link href={routes.safety}>how to report someone</Link>.
        </p>
      </ContentSection>

      <ContentSection id="questions" title="Questions about the service">
        <p>
          Many common questions about matching, camera access and privacy are answered in the{' '}
          <Link href={routes.faq}>FAQ</Link> and on <Link href={routes.howItWorks}>how it works</Link>.
        </p>
      </ContentSection>

      <ContentSection id="account" title="Your account and privacy">
        <p>
          You can change your username or password, or permanently delete your account, from your profile page after
          logging in. The <Link href={routes.privacy}>privacy policy</Link> explains exactly what is stored.
        </p>
      </ContentSection>

      {email && (
        <ContentSection id="email" title="Email us">
          <ContentSubsection title="Support, privacy and legal requests">
            <p>
              Write to <a href={`mailto:${email}`}>{email}</a>. Please do not include passwords or other sensitive
              information in your message.
            </p>
          </ContentSubsection>
        </ContentSection>
      )}
    </ContentPage>
  );
}
