import Link from 'next/link';
import { ContentPage, ContentSection, ContentSubsection } from '@/components/content/ContentPage';
import { appConfig } from '@/config/app.config';
import { routes } from '@/config/navigation.config';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata = pageMetadata('randomVideoChat');

export default function RandomVideoChatPage() {
  return (
    <ContentPage
      page="randomVideoChat"
      heading="Free random video chat with strangers"
      intro={
        <p>
          Random video chat puts you face to face with someone new in a few seconds. Press Start, allow your camera and
          microphone, and {appConfig.name} pairs you with another person who is looking to talk right now. If the
          conversation is not for you, press Next and meet someone else.
        </p>
      }
      related={['randomTextChat', 'howItWorks', 'safety', 'faq']}
    >
      <ContentSection id="what-is" title="What is random video chat?">
        <p>
          Random video chat is a one-to-one video call with a stranger chosen at random. You do not search for people,
          send requests or build a friends list. You simply start, and the service connects you with someone else who is
          waiting. It is a quick way to practise a language, hear a different point of view or just have a friendly
          conversation.
        </p>
        <p>
          Every call is between two people only. There are no group rooms, and nobody else can watch or join your
          conversation.
        </p>
      </ContentSection>

      <ContentSection id="start" title="How to start a video chat">
        <ol>
          <li>
            Open <Link href={routes.videoChat} prefetch={false}>Video Chat</Link> and confirm that you are {appConfig.minimumAge} or older.
          </li>
          <li>Allow camera and microphone access when your browser asks. You will see your own preview first.</li>
          <li>Press Start. You are matched with the next person who is also looking for a video chat.</li>
          <li>Talk for as long as you like. Press Next to meet someone new, or Stop to leave.</li>
        </ol>
      </ContentSection>

      <ContentSection id="requirements" title="What you need">
        <ContentSubsection title="A camera and a microphone">
          <p>
            Video chat is a two-way conversation, so a working camera and microphone are required to join. Your browser
            asks for permission before anything is shared, and you can turn either one off during a call with the
            buttons under the video. If you prefer not to use them, <Link href={routes.randomTextChat}>random text chat</Link>{' '}
            works without either.
          </p>
        </ContentSubsection>
        <ContentSubsection title="A modern browser">
          <p>
            Video calls use WebRTC, which is built into current versions of the major browsers on computers and phones.
            There is nothing to download or install.
          </p>
        </ContentSubsection>
        <ContentSubsection title="A stable connection">
          <p>
            Video quality adapts to your connection. A steady Wi-Fi or mobile data connection gives the smoothest picture.
          </p>
        </ContentSubsection>
      </ContentSection>

      <ContentSection id="free" title="Free, with no account needed">
        <p>
          Video chat is free and you can start as a guest. Creating an account is optional and does not change how
          matching works. Text chat users and video chat users are kept in separate queues, so you are always matched with
          someone who also wants a video call.
        </p>
      </ContentSection>

      <ContentSection id="privacy" title="Privacy during a video call">
        <p>
          Calls are never recorded, and there is no call history. Video and audio usually travel directly between the two
          browsers, encrypted by the browsers themselves. Because a direct connection exchanges network addresses, the
          other person may be able to see your IP address. Read the <Link href={routes.safety}>safety guidelines</Link>{' '}
          and the <Link href={routes.privacy}>privacy policy</Link> for the details.
        </p>
      </ContentSection>
    </ContentPage>
  );
}
