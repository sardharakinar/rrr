import { LegalPage, type LegalSection } from '@/components/layout/LegalPage';
import { appConfig } from '@/config/app.config';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata = pageMetadata('terms');

const sections: LegalSection[] = [
  {
    heading: 'Eligibility',
    body: (
      <p>
        You must be at least {appConfig.minimumAge} years old to use {appConfig.name}. By starting a chat you confirm that
        you meet this requirement.
      </p>
    ),
  },
  {
    heading: 'Acceptable behaviour',
    body: (
      <>
        <p>You agree not to:</p>
        <ul>
          <li>Share nudity, sexual content or anything involving minors.</li>
          <li>Harass, threaten, bully or intimidate anyone.</li>
          <li>Post hate speech or content that promotes violence.</li>
          <li>Spam, advertise, scam or impersonate others.</li>
          <li>Record, screenshot or share another person&apos;s video, voice or messages without consent.</li>
          <li>Attempt to disrupt, overload or gain unauthorised access to the service.</li>
        </ul>
      </>
    ),
  },
  {
    heading: 'Strangers are strangers',
    body: (
      <p>
        You chat with people you do not know. Never share personal information such as your full name, address, phone
        number or financial details. Leave any conversation that makes you uncomfortable and report it.
      </p>
    ),
  },
  {
    heading: 'Reporting',
    body: <p>Use the report button during or right after a chat. False or abusive reports are themselves a violation.</p>,
  },
  {
    heading: 'Camera and microphone',
    body: (
      <p>
        Video chat requires access to your camera and microphone. You can revoke access at any time in your browser
        settings. Text chat works without them.
      </p>
    ),
  },
  {
    heading: 'Accounts',
    body: (
      <p>
        You are responsible for keeping your password secure. You may delete your account at any time. We may suspend
        access to the service for violations of these terms.
      </p>
    ),
  },
  {
    heading: 'No warranty',
    body: (
      <p>
        The service is provided &quot;as is&quot; without guarantees of availability or of the conduct of other users. We
        are not responsible for content shared by users.
      </p>
    ),
  },
  {
    heading: 'Changes',
    body: <p>We may update these terms. Continued use after changes means you accept the updated terms.</p>,
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      page="terms"
      title="Terms and Conditions"
      updated="3 December 2026"
      intro={<p>Please read these terms carefully. They keep {appConfig.name} safe and enjoyable for everyone.</p>}
      sections={sections}
    />
  );
}
