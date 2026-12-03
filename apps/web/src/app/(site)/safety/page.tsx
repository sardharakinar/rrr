import Link from 'next/link';
import { ContentPage, ContentSection, ContentSubsection } from '@/components/content/ContentPage';
import { appConfig } from '@/config/app.config';
import { routes } from '@/config/navigation.config';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata = pageMetadata('safety');

export default function SafetyPage() {
  return (
    <ContentPage
      page="safety"
      heading="Safety guidelines for chatting with strangers"
      intro={
        <p>
          Most conversations with strangers are friendly, but you should always stay in control. These guidelines explain
          how to protect yourself, what the service does and does not share, and what to do if something goes wrong.
        </p>
      }
      related={['faq', 'randomVideoChat', 'contact', 'terms']}
    >
      <ContentSection id="rules" title="Community rules">
        <ul>
          <li>You must be {appConfig.minimumAge} or older to use {appConfig.name}.</li>
          <li>No nudity, sexual content or anything involving minors.</li>
          <li>No harassment, threats, bullying or intimidation.</li>
          <li>No hate speech or content that promotes violence.</li>
          <li>No spam, advertising, scams or impersonation.</li>
          <li>No recording, screenshots or sharing of another person&apos;s video, voice or messages without consent.</li>
        </ul>
        <p>
          The full rules are in the <Link href={routes.terms}>terms and conditions</Link>.
        </p>
      </ContentSection>

      <ContentSection id="personal-info" title="Protect your personal information">
        <ul>
          <li>Do not share your full name, home address, school or workplace, phone number or social media accounts.</li>
          <li>Never send money, gift cards, passwords or verification codes to someone you meet in a chat.</li>
          <li>Be careful with links from strangers. Do not download files they send you elsewhere.</li>
          <li>
            Remember that the other person can take a screenshot or record their screen, even though {appConfig.name}{' '}
            never saves chats.
          </li>
        </ul>
      </ContentSection>

      <ContentSection id="video-safety" title="How to use video chat safely">
        <ContentSubsection title="Check your background">
          <p>
            Before you press Start, look at your camera preview. Remove anything that could identify you or where you
            live, such as letters, photos, windows with a recognisable view, or a school or work uniform.
          </p>
        </ContentSubsection>
        <ContentSubsection title="Use the camera and microphone buttons">
          <p>
            You can turn your camera or microphone off at any moment during a call. If a conversation makes you
            uncomfortable, press Next or Stop. You do not owe anyone an explanation.
          </p>
        </ContentSubsection>
        <ContentSubsection title="Understand what a video call shares">
          <p>
            Video usually travels directly between the two browsers. A direct connection works by exchanging network
            addresses, so the other person may be able to see your IP address, which can reveal an approximate location.
            Text chat never shares your IP address. If this concerns you, use{' '}
            <Link href={routes.randomTextChat}>text chat</Link> or a VPN.
          </p>
        </ContentSubsection>
      </ContentSection>

      <ContentSection id="report" title="How to report someone">
        <ol>
          <li>Press Report during the chat, or straight after it ends.</li>
          <li>Choose the reason that fits best and add any details that will help a moderator.</li>
          <li>Send the report, then press Next or Stop if you have not already.</li>
        </ol>
        <p>
          Reports go to the moderation team for review. They do not include your messages. Report anyone who appears to
          be under {appConfig.minimumAge}, shares sexual content, threatens or harasses you, or asks for money.
        </p>
      </ContentSection>

      <ContentSection id="danger" title="If you feel unsafe">
        <p>
          End the chat immediately. If someone threatens you or you believe a person is in danger, contact your local
          police or emergency services. You can also <Link href={routes.contact}>contact us</Link>.
        </p>
      </ContentSection>
    </ContentPage>
  );
}
