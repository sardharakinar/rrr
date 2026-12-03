import type { LucideIcon } from 'lucide-react';
import { Activity, Flag, LayoutDashboard, MessageSquare, Video } from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon?: LucideIcon;
}

export interface NavGroup {
  heading: string;
  items: NavItem[];
}

export const routes = {
  home: '/',
  randomVideoChat: '/random-video-chat',
  randomTextChat: '/random-text-chat',
  talkToStrangers: '/talk-to-strangers',
  howItWorks: '/how-it-works',
  safety: '/safety',
  faq: '/faq',
  about: '/about',
  contact: '/contact',
  textChat: '/chat/text',
  videoChat: '/chat/video',
  login: '/login',
  register: '/register',
  profile: '/profile',
  privacy: '/privacy-policy',
  terms: '/terms',
  status: '/status',
  adminLogin: '/admin/login',
  adminOverview: '/admin',
  adminConnections: '/admin/connections',
  adminReports: '/admin/reports',
} as const;

const SOCKET_ROUTES: string[] = [routes.textChat, routes.videoChat, routes.status];

export function prefetchFor(href: string): false | undefined {
  return SOCKET_ROUTES.some((route) => href === route || href.startsWith(`${route}/`)) ? false : undefined;
}

export const mainNav: NavItem[] = [
  { href: routes.textChat, label: 'Text Chat', icon: MessageSquare },
  { href: routes.videoChat, label: 'Video Chat', icon: Video },
];

export const footerNav: NavGroup[] = [
  {
    heading: 'Chat',
    items: [
      { href: routes.randomVideoChat, label: 'Random Video Chat' },
      { href: routes.randomTextChat, label: 'Random Text Chat' },
      { href: routes.talkToStrangers, label: 'Talk to Strangers' },
    ],
  },
  {
    heading: 'Help',
    items: [
      { href: routes.howItWorks, label: 'How It Works' },
      { href: routes.safety, label: 'Safety Guidelines' },
      { href: routes.faq, label: 'FAQ' },
      { href: routes.status, label: 'System Status' },
    ],
  },
  {
    heading: 'About',
    items: [
      { href: routes.about, label: 'About Us' },
      { href: routes.contact, label: 'Contact' },
      { href: routes.privacy, label: 'Privacy Policy' },
      { href: routes.terms, label: 'Terms & Conditions' },
    ],
  },
];

export const adminNav: NavItem[] = [
  { href: routes.adminOverview, label: 'Overview', icon: LayoutDashboard },
  { href: routes.adminConnections, label: 'Live Connections', icon: Activity },
  { href: routes.adminReports, label: 'Reports', icon: Flag },
];
