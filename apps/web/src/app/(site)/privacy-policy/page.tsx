import { LegalPage, type LegalSection } from '@/components/layout/LegalPage';
import { appConfig } from '@/config/app.config';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata = pageMetadata('privacy');

const sections: LegalSection[] = [
  {
    heading: 'What we store',
    body: (
      <>
        <p>We only store information for registered accounts:</p>
        <ul>
          <li>Username and email address.</li>
          <li>A securely hashed password (we never store your actual password).</li>
          <li>Account role, creation date and login security counters used to block password-guessing.</li>
          <li>The date you accepted these terms.</li>
        </ul>
        <p>Guests have no stored account or profile.</p>
      </>
    ),
  },
  {
    heading: 'What we never store',
    body: (
      <ul>
        <li>Chat messages.</li>
        <li>Audio or video — calls are never recorded.</li>
        <li>Call or chat history, or who you talked to.</li>
        <li>Guest sessions, IP address history or activity logs.</li>
      </ul>
    ),
  },
  {
    heading: 'Live, temporary information',
    body: (
      <>
        <p>
          While you are connected, our server keeps temporary information in memory so the service works: your session
          status (searching or chatting), the chat mode, and an approximate country derived from your IP address. Your IP
          address is used once to estimate your country and is then discarded.
        </p>
        <p>This information disappears when you disconnect or when the server restarts.</p>
      </>
    ),
  },
  {
    heading: 'Country detection',
    body: (
      <>
        <p>
          When you connect, your approximate country is looked up from your IP address using an offline database on our
          own server. No outside service is contacted. Only the two-letter country code is kept, in memory, until you
          disconnect. Your IP address is not stored, logged or shown to anyone, including administrators.
        </p>
        <p>
          This product includes GeoLite2 data created by MaxMind, available from{' '}
          <a href="https://www.maxmind.com" className="text-accent underline underline-offset-2" rel="noopener noreferrer" target="_blank">
            https://www.maxmind.com
          </a>
          .
        </p>
      </>
    ),
  },
  {
    heading: 'Video and audio',
    body: (
      <>
        <p>
          Video and audio travel directly between you and the other person whenever possible, encrypted end to end by your
          browsers. When a direct connection is not possible, the encrypted media is relayed through our relay server. It
          is never recorded.
        </p>
        <p>
          <strong className="text-foreground">Important:</strong> a direct connection works by your browsers exchanging
          network addresses, so the person you video chat with may be able to see your IP address, which can reveal your
          approximate location. Text chat never shares your IP address with the other person. If this concerns you, use
          text chat or a VPN.
        </p>
      </>
    ),
  },
  {
    heading: 'Reports',
    body: (
      <p>
        If you report someone, we temporarily keep the report reason, optional details, chat mode, approximate countries
        and an anonymous session reference so moderators can review it. Reports do not include message content and are
        deleted automatically.
      </p>
    ),
  },
  {
    heading: 'Cookies',
    body: (
      <p>
        Registered users receive a secure, HTTP-only login cookie. We do not use advertising or tracking cookies at this
        time.
      </p>
    ),
  },
  {
    heading: 'Your choices',
    body: (
      <p>
        You can change your username or password, or permanently delete your account at any time from your profile page.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      page="privacy"
      title="Privacy Policy"
      updated="3 December 2026"
      intro={<p>{appConfig.name} is built to collect as little information as possible. This page explains exactly what we keep and why.</p>}
      sections={sections}
    />
  );
}
