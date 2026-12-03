import Link from 'next/link';
import { ContentPage, ContentSection, ContentSubsection } from '@/components/content/ContentPage';
import { appConfig } from '@/config/app.config';
import { routes } from '@/config/navigation.config';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata = pageMetadata('howItWorks');

export default function HowItWorksPage() {
  return (
    <ContentPage
      page="howItWorks"
      heading="How random video and text chat works"
      intro={
        <p>
          {appConfig.name} is designed to be simple: choose text or video, press Start, and talk. This page explains what
          happens behind that button, what your browser needs, and how to move between conversations.
        </p>
      }
      related={['randomVideoChat', 'randomTextChat', 'faq', 'safety']}
    >
      <ContentSection id="matching" title="How random matching works">
        <p>
          When you press Start, you join a queue of people who want the same kind of chat as you. Text chat and video chat
          have separate queues, so a text user is never paired with a video user. As soon as two people are waiting, they
          are paired at random and the chat begins. When many people are online, this usually takes a few seconds.
        </p>
        <p>
          You are never matched with yourself, and you can only be in one chat at a time. If you open the chat in a second
          tab, the newest tab takes over and the older one is disconnected. After a chat ends, you will not be paired with
          the same person again straight away.
        </p>
      </ContentSection>

      <ContentSection id="text" title="How to start a random text chat">
        <ol>
          <li>
            Go to <Link href={routes.textChat} prefetch={false}>Text Chat</Link>.
          </li>
          <li>Confirm that you are {appConfig.minimumAge} or older and accept the terms. You are asked again when you open the site in a new browser tab or window.</li>
          <li>Press Start and wait to be matched.</li>
          <li>Type a message and press Enter or the send button.</li>
        </ol>
      </ContentSection>

      <ContentSection id="video" title="How to start a random video chat">
        <ol>
          <li>
            Go to <Link href={routes.videoChat} prefetch={false}>Video Chat</Link> and confirm your age.
          </li>
          <li>Allow camera and microphone access when your browser asks.</li>
          <li>Check your preview, then press Start.</li>
          <li>When you are matched, the other person&apos;s video appears and you can also send text messages alongside it.</li>
        </ol>
      </ContentSection>

      <ContentSection id="permissions" title="Camera and microphone permissions">
        <p>
          Browsers protect your camera and microphone, so a website can only use them after you allow it. The permission
          prompt appears the first time you open video chat. Your camera and microphone are only active while the video
          chat page is open, and they turn off when you leave it.
        </p>
        <ContentSubsection title="If you blocked access by mistake">
          <ol>
            <li>Click the icon next to the address bar, usually a padlock or settings icon.</li>
            <li>Find Camera and Microphone in the site settings and set both to Allow.</li>
            <li>Reload the page and press Try again.</li>
          </ol>
          <p>
            On a phone, you may also need to allow camera and microphone access for the browser app itself in your device
            settings.
          </p>
        </ContentSubsection>
        <ContentSubsection title="If another app is using your camera">
          <p>
            Close other apps that might be using the camera, such as video calling software, then try again.
          </p>
        </ContentSubsection>
      </ContentSection>

      <ContentSection id="controls" title="Next, Stop and Report">
        <ul>
          <li>
            <strong>Next</strong> ends the current chat and starts looking for someone new straight away.
          </li>
          <li>
            <strong>Stop</strong> ends the chat and returns you to the start screen.
          </li>
          <li>
            <strong>Report</strong> sends a report about the current or most recent partner to the moderation team.
          </li>
        </ul>
        <p>
          If the other person leaves, you will see a notice and can start a new chat when you are ready.
        </p>
      </ContentSection>

      <ContentSection id="accounts" title="Guests and accounts">
        <p>
          You can chat as a guest without giving any details. If you <Link href={routes.register}>create an account</Link>,
          only your username, email address and a hashed password are stored. Accounts do not change how matching works,
          and chats are never linked to an account or saved.
        </p>
      </ContentSection>
    </ContentPage>
  );
}
