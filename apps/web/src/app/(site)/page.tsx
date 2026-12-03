import {
  ArrowRight,
  Camera,
  Flag,
  Globe2,
  Lock,
  MessageSquare,
  Shuffle,
  ShieldCheck,
  UserRoundX,
  Video,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { FaqList } from '@/components/content/FaqList';
import { PageContainer } from '@/components/layout/PageContainer';
import { JsonLd } from '@/components/seo/JsonLd';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { appConfig } from '@/config/app.config';
import { routes } from '@/config/navigation.config';
import { homepageFaqItems } from '@/content/faq';
import { pageMetadata } from '@/lib/seo/metadata';
import { organizationSchema, webApplicationSchema, websiteSchema } from '@/lib/seo/structured-data';

export const metadata = pageMetadata('home');

const features = [
  {
    icon: Zap,
    title: 'Instant matching',
    description: 'Get paired with a random stranger in seconds. Not feeling it? Hit Next.',
  },
  {
    icon: UserRoundX,
    title: 'No sign-up needed',
    description: 'Jump in as a guest. Create an account only if you want one.',
  },
  {
    icon: Lock,
    title: 'Nothing is recorded',
    description: 'Messages, calls and video are never stored. When the chat ends, it is gone.',
  },
  {
    icon: Globe2,
    title: 'Meet the world',
    description: 'Talk with people from different countries and cultures.',
  },
];

const steps = [
  { title: 'Pick a mode', description: 'Choose text chat, or video chat if you have a camera and microphone.' },
  { title: 'Get matched', description: 'We connect you with a random person who is also looking to chat.' },
  { title: 'Say hi — or skip', description: 'Chat as long as you like, or press Next to meet someone new.' },
];

const modes = [
  {
    icon: MessageSquare,
    title: 'Random text chat',
    href: routes.randomTextChat,
    linkLabel: 'More about random text chat',
    description:
      'Chat by message with a random stranger. No camera or microphone needed, and the other person never sees your IP address. You can see when they are typing and when your message has arrived.',
  },
  {
    icon: Video,
    title: 'Random video chat',
    href: routes.randomVideoChat,
    linkLabel: 'More about random video chat',
    description:
      'Talk face to face with someone new. Video and audio are never recorded, and you can mute your microphone or turn off your camera at any time during the call.',
  },
];

const requirements = [
  {
    icon: UserRoundX,
    title: 'Guest access, no account needed',
    description:
      'Start chatting straight away as a guest. An account is optional and only stores a username, an email address and a hashed password.',
  },
  {
    icon: Camera,
    title: 'A camera and microphone for video',
    description:
      'Video chat needs both, and your browser asks for permission first. Text chat works without either.',
  },
  {
    icon: Globe2,
    title: 'Just a web browser',
    description:
      'Nothing to install. It works in current browsers on computers, tablets and phones.',
  },
];

function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-accent"
    >
      {children}
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );
}

const rules = [
  { icon: ShieldCheck, text: `You must be ${appConfig.minimumAge} or older.` },
  { icon: Flag, text: 'Report anyone who is abusive, explicit or underage.' },
  { icon: Shuffle, text: 'Not comfortable? Leave any chat instantly.' },
];

export default function LandingPage() {
  return (
    <>
      <JsonLd data={[websiteSchema(), organizationSchema(), webApplicationSchema()]} />
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[-12rem] h-[32rem] w-[52rem] -translate-x-1/2 rounded-full bg-primary/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-10rem] top-40 h-72 w-72 rounded-full bg-accent/15 blur-3xl"
        />
        <PageContainer className="relative py-20 text-center sm:py-28">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-medium text-secondary">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            Free, anonymous and instant
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-6xl">
            Random video chat with{' '}
            <span className="bg-linear-to-r from-secondary via-primary to-accent bg-clip-text text-transparent">strangers</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-muted sm:text-lg">
            Free one-to-one video and text chat with people around the world. One click to start, one click to skip, and
            no sign-up needed.
          </p>
          <div className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <ButtonLink href={routes.textChat} size="lg" leftIcon={<MessageSquare className="h-5 w-5" />}>
              Start Text Chat
            </ButtonLink>
            <ButtonLink href={routes.videoChat} size="lg" variant="secondary" leftIcon={<Video className="h-5 w-5 text-accent" />}>
              Start Video Chat
            </ButtonLink>
          </div>
          <p className="mt-4 text-xs text-muted">
            By starting a chat you confirm you are {appConfig.minimumAge}+ and agree to our terms.
          </p>
        </PageContainer>
      </section>

      <section aria-labelledby="features-heading" className="py-16">
        <PageContainer>
          <h2 id="features-heading" className="sr-only">
            Why people choose {appConfig.name}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({ icon: Icon, title, description }) => (
              <Card key={title} interactive>
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-secondary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm text-muted">{description}</p>
              </Card>
            ))}
          </div>
        </PageContainer>
      </section>

      <section aria-labelledby="what-heading" className="py-16">
        <PageContainer size="md">
          <h2 id="what-heading" className="text-2xl font-bold sm:text-3xl">
            What is random video chat?
          </h2>
          <div className="mt-5 space-y-4 leading-relaxed text-muted">
            <p>
              Random video chat is a one-to-one video call with a stranger chosen at random. There are no profiles to
              browse and no friend requests to send. You press Start, and {appConfig.name} connects you with another
              person who wants to talk at the same moment.
            </p>
            <p>
              It is an easy way to meet new people online, practise a language, or simply have a conversation with
              someone you would never otherwise meet. If a chat is not for you, press Next and you are talking to
              someone new a few seconds later.
            </p>
          </div>
          <div className="mt-6">
            <TextLink href={routes.randomVideoChat}>Learn more about free random video chat</TextLink>
          </div>
        </PageContainer>
      </section>

      <section aria-labelledby="how-heading" className="py-16">
        <PageContainer>
          <h2 id="how-heading" className="text-center text-2xl font-bold sm:text-3xl">
            How it works
          </h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="relative rounded-2xl border border-border bg-card/50 p-6">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-linear-to-br from-primary to-accent text-sm font-bold">
                  {index + 1}
                </span>
                <h3 className="mt-4 font-semibold">{step.title}</h3>
                <p className="mt-1.5 text-sm text-muted">{step.description}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 text-center">
            <TextLink href={routes.howItWorks}>See how it works in detail</TextLink>
          </div>
        </PageContainer>
      </section>

      <section aria-labelledby="modes-heading" className="py-16">
        <PageContainer>
          <h2 id="modes-heading" className="text-center text-2xl font-bold sm:text-3xl">
            Text chat or video chat
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted">
            Two ways to talk to strangers online. Text and video users are matched separately, so you always meet someone
            who wants the same kind of chat.
          </p>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {modes.map(({ icon: Icon, title, description, href, linkLabel }) => (
              <Card key={title} className="flex flex-col">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-secondary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{description}</p>
                <div className="mt-5 text-sm">
                  <TextLink href={href}>{linkLabel}</TextLink>
                </div>
              </Card>
            ))}
          </div>
        </PageContainer>
      </section>

      <section aria-labelledby="needs-heading" className="py-16">
        <PageContainer>
          <h2 id="needs-heading" className="text-center text-2xl font-bold sm:text-3xl">
            What you need to start
          </h2>
          <ul className="mt-10 grid gap-6 md:grid-cols-3">
            {requirements.map(({ icon: Icon, title, description }) => (
              <li key={title} className="rounded-2xl border border-border bg-card/50 p-6">
                <Icon className="h-6 w-6 text-accent" aria-hidden="true" />
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{description}</p>
              </li>
            ))}
          </ul>
        </PageContainer>
      </section>

      <section aria-labelledby="safety-heading" className="py-16">
        <PageContainer>
          <div className="relative overflow-hidden rounded-3xl border border-border bg-linear-to-br from-card to-background p-8 sm:p-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-primary/20 blur-3xl"
            />
            <div className="relative grid gap-10 md:grid-cols-2 md:items-center">
              <div>
                <h2 id="safety-heading" className="text-2xl font-bold sm:text-3xl">
                  Safety comes first
                </h2>
                <p className="mt-3 text-muted">
                  Every chat has a report button, and moderators review reports to keep the community respectful. Chat
                  messages, video and call history are never stored.
                </p>
                <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm">
                  <TextLink href={routes.safety}>Read the safety guidelines</TextLink>
                  <TextLink href={routes.privacy}>Privacy policy</TextLink>
                </div>
              </div>
              <ul className="space-y-3">
                {rules.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-3 rounded-xl border border-border bg-background/60 p-4 text-sm">
                    <Icon className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </PageContainer>
      </section>

      <section aria-labelledby="faq-heading" className="py-16">
        <PageContainer size="md">
          <h2 id="faq-heading" className="text-center text-2xl font-bold sm:text-3xl">
            Frequently asked questions
          </h2>
          <div className="mt-8">
            <FaqList items={homepageFaqItems} />
          </div>
          <div className="mt-6 text-center">
            <TextLink href={routes.faq}>See all questions</TextLink>
          </div>
        </PageContainer>
      </section>

      <section className="pb-20 pt-8">
        <PageContainer className="text-center">
          <h2 className="text-2xl font-bold sm:text-3xl">Ready to meet someone?</h2>
          <p className="mt-2 text-muted">Someone new is one click away.</p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink href={routes.textChat} size="lg">
              Start chatting
            </ButtonLink>
            <ButtonLink href={routes.register} size="lg" variant="outline">
              Create a free account
            </ButtonLink>
          </div>
        </PageContainer>
      </section>
    </>
  );
}
