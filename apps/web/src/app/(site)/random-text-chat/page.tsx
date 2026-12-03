import Link from 'next/link';
import { ContentPage, ContentSection, ContentSubsection } from '@/components/content/ContentPage';
import { appConfig } from '@/config/app.config';
import { routes } from '@/config/navigation.config';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata = pageMetadata('randomTextChat');

export default function RandomTextChatPage() {
  return (
    <ContentPage
      page="randomTextChat"
      heading="Random text chat with strangers"
      intro={
        <p>
          Not in the mood for a camera? Random text chat pairs you with a stranger for a one-to-one conversation by
          message. There is no camera, no microphone and no account needed, just a conversation with someone new.
        </p>
      }
      related={['randomVideoChat', 'talkToStrangers', 'howItWorks', 'safety']}
    >
      <ContentSection id="start" title="How to start a random text chat">
        <ol>
          <li>
            Open <Link href={routes.textChat} prefetch={false}>Text Chat</Link> and confirm that you are {appConfig.minimumAge} or older.
          </li>
          <li>Press Start. You are matched with the next person who is also looking for a text chat.</li>
          <li>Say hello. You can see when the other person is typing, and a tick shows when your message has arrived.</li>
          <li>Press Next to move on to someone new, or Stop to end the chat.</li>
        </ol>
      </ContentSection>

      <ContentSection id="why-text" title="Why choose text chat">
        <ContentSubsection title="No camera or microphone">
          <p>
            Text chat works on any device with a browser. It is a good choice in a quiet place, on a slow connection, or
            when you simply prefer to write.
          </p>
        </ContentSubsection>
        <ContentSubsection title="More privacy">
          <p>
            The other person sees your messages and your approximate country, but not your username, email address or IP
            address. Text chat never shares your network address with the other person.
          </p>
        </ContentSubsection>
        <ContentSubsection title="Time to think">
          <p>
            Writing gives you a moment to think before you reply, which many people find easier when talking to someone
            new or practising another language.
          </p>
        </ContentSubsection>
      </ContentSection>

      <ContentSection id="messages" title="What happens to your messages">
        <p>
          Messages are passed straight to the other person and are never saved. When the chat ends, the conversation is
          gone for both of you. There is no history to search, export or recover, so do not share anything you would not
          want a stranger to keep, such as a screenshot.
        </p>
      </ContentSection>

      <ContentSection id="etiquette" title="Good chat etiquette">
        <ul>
          <li>Start with a friendly greeting. A short question is often the easiest way to begin.</li>
          <li>Respect people who want to move on. Pressing Next is normal and never personal.</li>
          <li>Keep personal details to yourself, such as your full name, address or social media accounts.</li>
          <li>
            Report anyone who is abusive, explicit or appears to be underage. See the{' '}
            <Link href={routes.safety}>safety guidelines</Link> for more.
          </li>
        </ul>
      </ContentSection>
    </ContentPage>
  );
}
