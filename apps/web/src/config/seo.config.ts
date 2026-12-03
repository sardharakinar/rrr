import { appConfig } from './app.config';
import { publicEnv } from './env';
import { routes } from './navigation.config';

function normaliseOrigin(url: string): string {
  return new URL(url).origin;
}

export interface SeoPage {
  label: string;
  path: string;
  title: string;
  description: string;
  keywords: readonly string[];
  absoluteTitle?: boolean;
}

export const seoConfig = {
  siteName: appConfig.name,
  siteUrl: normaliseOrigin(publicEnv.NEXT_PUBLIC_SITE_URL),
  defaultTitle: `Random Video Chat & Text Chat with Strangers | ${appConfig.name}`,
  titleTemplate: `%s | ${appConfig.name}`,
  defaultDescription:
    'Free random video chat and text chat with strangers. Meet new people online in one click with no sign-up. Nothing is recorded, and you can skip at any time.',
  defaultKeywords: [
    'random video chat',
    'random text chat',
    'talk to strangers online',
    'free video chat',
    'video chat with strangers',
    'meet new people online',
    'online stranger chat',
  ],
  locale: {
    htmlLang: 'en',
    openGraph: 'en_US',
    supported: ['en'],
  },
  socialImage: {
    alt: `${appConfig.name}: random video and text chat with strangers`,
    width: 1200,
    height: 630,
  },
  twitter: {
    card: 'summary_large_image',
  },
  contactEmail: publicEnv.NEXT_PUBLIC_CONTACT_EMAIL,
  googleSiteVerification: publicEnv.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
} as const;

export const seoPages = {
  home: {
    label: 'Home',
    path: routes.home,
    title: `Random Video Chat & Text Chat with Strangers | ${appConfig.name}`,
    absoluteTitle: true,
    description: seoConfig.defaultDescription,
    keywords: ['random video chat', 'online stranger chat', 'random text chat', 'meet new people online'],
  },
  randomVideoChat: {
    label: 'Random Video Chat',
    path: routes.randomVideoChat,
    title: 'Free Random Video Chat with Strangers',
    description:
      'Start a free random video chat with a stranger in one click. No account needed, nothing is recorded, and you can skip to someone new whenever you like.',
    keywords: ['random video chat', 'free video chat', 'video chat with strangers'],
  },
  randomTextChat: {
    label: 'Random Text Chat',
    path: routes.randomTextChat,
    title: 'Random Text Chat with Strangers, No Sign-Up',
    description:
      'Chat by text with a random stranger, no camera or account needed. Messages are never stored, and you can leave or skip to a new person at any time.',
    keywords: ['random text chat', 'anonymous text chat', 'online stranger chat'],
  },
  talkToStrangers: {
    label: 'Talk to Strangers',
    path: routes.talkToStrangers,
    title: 'Talk to Strangers Online, Free and Anonymous',
    description:
      'Talk to strangers online and meet new people from around the world by text or video. Free, no sign-up, and nothing you say is saved.',
    keywords: ['talk to strangers online', 'meet new people online', 'online stranger chat'],
  },
  howItWorks: {
    label: 'How It Works',
    path: routes.howItWorks,
    title: 'How Random Video and Text Chat Works',
    description:
      'Learn how random matching works, how to start a text or video chat, what camera and microphone access is needed, and how to skip or leave a chat.',
    keywords: ['how random video chat works', 'start a random text chat', 'camera and microphone permissions'],
  },
  safety: {
    label: 'Safety Guidelines',
    path: routes.safety,
    title: 'Safety Guidelines for Chatting with Strangers',
    description:
      'Practical tips for chatting with strangers safely: protect your personal information, use the report button, and understand what video chat shares.',
    keywords: ['video chat safety', 'safe stranger chat', 'online chat safety tips'],
  },
  faq: {
    label: 'FAQ',
    path: routes.faq,
    title: 'Frequently Asked Questions',
    description:
      'Answers to common questions about random video chat and text chat: cost, accounts, privacy, camera access, reporting and age requirements.',
    keywords: ['random video chat FAQ', 'stranger chat privacy', 'video chat questions'],
  },
  about: {
    label: 'About Us',
    path: routes.about,
    title: 'About Us',
    description: `Why ${appConfig.name} exists, what it does, and the privacy principles behind a simple random text and video chat service.`,
    keywords: ['about stranger chat', 'private random chat'],
  },
  contact: {
    label: 'Contact',
    path: routes.contact,
    title: 'Contact Us',
    description: `How to reach the ${appConfig.name} team, report a user during a chat, or ask a question about your account or privacy.`,
    keywords: ['contact stranger chat', 'report a user'],
  },
  privacy: {
    label: 'Privacy Policy',
    path: routes.privacy,
    title: 'Privacy Policy',
    description: `What ${appConfig.name} stores, what it never stores, and how video, country detection, reports and cookies work.`,
    keywords: ['privacy policy', 'stranger chat privacy'],
  },
  terms: {
    label: 'Terms and Conditions',
    path: routes.terms,
    title: 'Terms and Conditions',
    description: `The rules for using ${appConfig.name}, including the age requirement, acceptable behaviour and how reports are handled.`,
    keywords: ['terms and conditions', 'chat rules'],
  },
} as const satisfies Record<string, SeoPage>;

export type SeoPageKey = keyof typeof seoPages;

export function absoluteUrl(path: string): string {
  return new URL(path, seoConfig.siteUrl).toString();
}

export const indexablePageKeys = Object.keys(seoPages) as SeoPageKey[];

export const crawlerDisallowedPaths = ['/admin', '/api/', routes.profile] as const;
