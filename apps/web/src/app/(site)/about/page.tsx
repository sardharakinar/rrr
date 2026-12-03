import Link from 'next/link';
import { ContentPage, ContentSection } from '@/components/content/ContentPage';
import { appConfig } from '@/config/app.config';
import { routes } from '@/config/navigation.config';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata = pageMetadata('about');

export default function AboutPage() {
  return (
    <ContentPage
      page="about"
      heading={`About ${appConfig.name}`}
      intro={
        <p>
          {appConfig.name} is a simple way to meet someone new. One button starts a text or video conversation with a
          random person, and one button moves on. We built it around a single idea: talking to a stranger should be quick,
          free and private.
        </p>
      }
      related={['howItWorks', 'safety', 'privacy', 'contact']}
    >
      <ContentSection id="what-we-do" title="What we do">
        <p>
          We match people who want to chat at the same moment, then get out of the way. There are no profiles to fill in,
          no followers and no feeds. You can chat <Link href={routes.randomTextChat}>by text</Link> or{' '}
          <Link href={routes.randomVideoChat}>by video</Link>, as a guest or with an optional account.
        </p>
      </ContentSection>

      <ContentSection id="principles" title="Our principles">
        <ul>
          <li>
            <strong>Keep as little as possible.</strong> We store accounts and login details only. Chat messages, video,
            call history and guest activity are never stored.
          </li>
          <li>
            <strong>No sign-up wall.</strong> Anyone aged {appConfig.minimumAge} or over can start chatting as a guest.
          </li>
          <li>
            <strong>Respect comes first.</strong> Every chat has a report button, and reports are reviewed by moderators.
          </li>
          <li>
            <strong>Be honest about trade-offs.</strong> We explain clearly what a video call shares, so you can choose
            what suits you.
          </li>
        </ul>
      </ContentSection>

      <ContentSection id="learn-more" title="Learn more">
        <p>
          Read <Link href={routes.howItWorks}>how it works</Link>, our <Link href={routes.safety}>safety guidelines</Link>{' '}
          and the <Link href={routes.privacy}>privacy policy</Link>, or <Link href={routes.contact}>get in touch</Link>.
        </p>
      </ContentSection>
    </ContentPage>
  );
}
