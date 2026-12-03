import { appConfig } from '@/config/app.config';

export interface FaqItem {
  question: string;
  answer: string;
}

export interface FaqGroup {
  heading: string;
  items: FaqItem[];
}

const name = appConfig.name;
const age = appConfig.minimumAge;

export const faqGroups: FaqGroup[] = [
  {
    heading: 'Getting started',
    items: [
      {
        question: `Is ${name} free?`,
        answer: `Yes. Text chat and video chat are free to use, and there is nothing to buy.`,
      },
      {
        question: 'Do I need an account to chat?',
        answer:
          'No. You can start a text or video chat straight away as a guest. An account is optional and only stores a username, an email address and a securely hashed password.',
      },
      {
        question: 'Who can use the service?',
        answer: `Only adults aged ${age} or older. You confirm your age before your first chat, and anyone who appears to be underage should be reported.`,
      },
      {
        question: 'Do I need to install an app?',
        answer:
          'No. Everything runs in your web browser on a computer, tablet or phone. Video chat uses WebRTC, which is built into current versions of the major browsers.',
      },
    ],
  },
  {
    heading: 'Chatting',
    items: [
      {
        question: 'How does random matching work?',
        answer:
          'When you press Start, you join a queue of people looking for the same kind of chat. You are paired with someone else who is waiting, usually within a few seconds when other people are online. Text chat users and video chat users are never mixed.',
      },
      {
        question: 'Can I skip to a different person?',
        answer:
          'Yes. Press Next at any time to end the current chat and be matched with someone new. Press Stop to leave without starting a new chat.',
      },
      {
        question: 'Will I be matched with the same person again?',
        answer:
          'Not immediately. After a chat ends, you will not be matched with the same person again for a short while, so pressing Next brings someone new whenever others are waiting.',
      },
      {
        question: 'What does the other person see about me?',
        answer:
          'In text chat, the other person sees your messages and your approximate country. They do not see your username, email address or IP address. In video chat, they also see and hear you through your camera and microphone.',
      },
    ],
  },
  {
    heading: 'Video, camera and microphone',
    items: [
      {
        question: 'Why does video chat need my camera and microphone?',
        answer:
          'Video chat is a two-way conversation, so both people need a working camera and microphone. Your browser asks for permission before anything is shared. If you do not want to use them, text chat works without either.',
      },
      {
        question: 'I blocked camera access by mistake. How do I fix it?',
        answer:
          'Open the site settings in your browser, usually through the icon next to the address bar, allow the camera and microphone for this site, then reload the page and press Try again.',
      },
      {
        question: 'Can I mute myself or turn off my camera during a call?',
        answer:
          'Yes. The microphone and camera buttons under the video turn each one off and on at any time. The other person sees that your camera is off.',
      },
    ],
  },
  {
    heading: 'Privacy and safety',
    items: [
      {
        question: 'Are chats or video calls recorded?',
        answer:
          'No. Messages are passed on to the other person and never saved, and video and audio are never recorded. When a chat ends, it is gone.',
      },
      {
        question: 'Can the other person see my IP address in video chat?',
        answer:
          'Possibly. Video usually travels directly between the two browsers, and a direct connection exchanges network addresses, which can reveal an approximate location. Text chat never shares your IP address with the other person. If this concerns you, use text chat or a VPN.',
      },
      {
        question: 'How do I report someone?',
        answer:
          'Use the Report button during the chat, or straight after it ends. Choose a reason and add details if you like. Reports go to the moderation team for review and do not include your messages.',
      },
      {
        question: 'Can I delete my account?',
        answer:
          'Yes. If you created an account, you can permanently delete it at any time from your profile page. Guests have no stored account to delete.',
      },
    ],
  },
];

export const allFaqItems: FaqItem[] = faqGroups.flatMap((group) => group.items);

export const homepageFaqItems: FaqItem[] = [
  faqGroups[0].items[0],
  faqGroups[0].items[1],
  faqGroups[2].items[0],
  faqGroups[3].items[0],
];
