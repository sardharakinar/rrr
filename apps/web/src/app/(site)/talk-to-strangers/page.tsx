import Link from 'next/link';
import { ContentPage, ContentSection, ContentSubsection } from '@/components/content/ContentPage';
import { appConfig } from '@/config/app.config';
import { routes } from '@/config/navigation.config';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata = pageMetadata('talkToStrangers');

export default function TalkToStrangersPage() {
  return (
    <ContentPage
      page="talkToStrangers"
      heading="Talk to strangers online and meet new people"
      intro={
        <p>
          Sometimes the best conversations are with people you have never met. {appConfig.name} connects you with a
          random person for a one-to-one chat, by text or by video, so you can meet new people online without profiles,
          followers or sign-up forms.
        </p>
      }
      related={['randomVideoChat', 'randomTextChat', 'safety', 'about']}
    >
      <ContentSection id="why" title="Why people talk to strangers">
        <ul>
          <li>
            <strong>A fresh perspective.</strong> Hear how people in other places live, work and think.
          </li>
          <li>
            <strong>Language practice.</strong> Practise a language with someone who speaks it, without the pressure of a
            lesson.
          </li>
          <li>
            <strong>Confidence.</strong> Short, low-stakes conversations are a good way to get more comfortable talking to
            new people.
          </li>
          <li>
            <strong>Company.</strong> Sometimes you just want someone to talk to for a few minutes.
          </li>
        </ul>
      </ContentSection>

      <ContentSection id="choose" title="Choose how you want to talk">
        <ContentSubsection title="By text">
          <p>
            <Link href={routes.randomTextChat}>Random text chat</Link> needs no camera or microphone, and the other person
            never sees your IP address. It is the most private way to start.
          </p>
        </ContentSubsection>
        <ContentSubsection title="By video">
          <p>
            <Link href={routes.randomVideoChat}>Random video chat</Link> is closer to meeting in person. You need a camera
            and a microphone, and you can turn either off during the call.
          </p>
        </ContentSubsection>
      </ContentSection>

      <ContentSection id="good-conversation" title="Tips for a good conversation">
        <ol>
          <li>Open with a simple question, such as where they are chatting from or what they are up to today.</li>
          <li>Listen and ask follow-up questions. People enjoy talking with someone who is curious.</li>
          <li>Find common ground: music, films, travel, food or the languages you speak.</li>
          <li>If it is not working, say goodbye and press Next. Nobody is offended by a skip.</li>
        </ol>
      </ContentSection>

      <ContentSection id="anonymous" title="Stay anonymous">
        <p>
          You do not need to give your name, and you should not share contact details, addresses or financial
          information with someone you have just met. Nothing you say is saved by {appConfig.name}, but the other person
          can always take a screenshot. Read the <Link href={routes.safety}>safety guidelines</Link> before your first
          chat.
        </p>
      </ContentSection>
    </ContentPage>
  );
}
