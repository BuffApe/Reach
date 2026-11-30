// reach's prototype: its screens as scenes (a view with synthetic sample props), the flow through
// them, and the design system's showcase. See them at http://localhost:4701/prototype while
// `pnpm dev` runs, and play the prototype's app at the app's /prototype. Milestone 1: Maya sends
// herself a first email (C-001, C-002, C-004, C-005). Follow the ape-prototype skill to change
// them and get a commit of them approved.
import { defineScenes } from '@buffcore/config';
import type * as admin from '../apps/admin/src/prototype/views.ts';
import type * as app from '../apps/app/src/prototype/views.ts';
import { showcase } from '../design/showcase.ts';
import { theme } from '../design/theme.ts';
import { usd } from './data/facts.ts';
import { answers, maya, siteProfile, siteReadCostCents, starterBalanceCents } from './data/maya.ts';
import { homePart } from './home-day.ts';
import { homeDay, homeMe } from './scenes-balance.ts';
import { consoleFlows, consoleScenes } from './scenes-console.ts';
import { peopleFlows, peopleScenes } from './scenes-people.ts';
import { shellFlows, shellScenes } from './scenes-shell.ts';

/** Taps do nothing in a scene; the prototype's app (`prototype/home.tsx`) is where they act. */
const tap = () => {};

const email = {
  subject: 'Welcome to Lumen Notes',
  draft: `Hi, and welcome to Lumen Notes. ${siteProfile.line} Reply to this email with any question and I'll answer it myself.\n\nSent with BuffApe Reach`,
  to: maya.email,
  cost: 'Free',
  onSend: tap,
  onChange: tap,
  onDone: tap,
};

const getStarted = {
  email: '',
  code: '',
  onProvider: tap,
  onChooseEmail: tap,
  onEmail: tap,
  onSendCode: tap,
  onCode: tap,
  onConfirm: tap,
  onResend: tap,
  onBack: tap,
};

const website = { url: 'lumennotes.example', onUrl: tap, onRead: tap, onNoWebsite: tap };

/** After the site read, before anyone came in: the starter credit less the read. */
const READ = starterBalanceCents - siteReadCostCents;

const understood = {
  name: siteProfile.businessName,
  line: siteProfile.line,
  tone: siteProfile.tone,
  questions: siteProfile.questions,
  source: 'website' as const,
  readCost: usd(siteReadCostCents),
  onName: tap,
  onLine: tap,
  onTone: tap,
  onConfirm: tap,
  onBack: tap,
};

const questions = {
  ...answers,
  onName: tap,
  onWhat: tap,
  onWho: tap,
  onVoice: tap,
  onDone: tap,
  onBack: tap,
};

const home = {
  name: maya.firstName,
  today: homeDay(),
  part: homePart(),
  me: homeMe,
  balance: usd(starterBalanceCents),
  onSelect: tap,
  onBalance: tap,
  onNext: tap,
};

export default defineScenes<{ app: typeof app; admin: typeof admin }>({
  theme,
  scenes: [
    {
      key: 'sign-up-and-workspace',
      title: 'Get started',
      surface: 'app',
      view: 'GetStartedView',
      props: { ...getStarted, step: 'choose' },
    },
    {
      key: 'get-started-code',
      title: 'Get started · the email code',
      surface: 'app',
      view: 'GetStartedView',
      props: { ...getStarted, step: 'code', email: maya.email, code: '' },
    },
    {
      key: 'home-empty',
      title: 'Home · empty workspace',
      surface: 'app',
      view: 'ShellHomeView',
      props: { ...home, siteRead: false, emailSent: false, next: 'website' },
    },
    {
      key: 'read-the-website',
      title: 'Paste your website',
      surface: 'app',
      view: 'WebsiteView',
      props: website,
    },
    {
      key: 'website-slow',
      title: 'Paste your website · reading',
      surface: 'app',
      view: 'WebsiteView',
      props: { ...website, reading: true },
    },
    {
      key: 'website-offline',
      title: 'Paste your website · offline',
      surface: 'app',
      view: 'WebsiteView',
      props: { ...website, offline: true },
    },
    {
      key: 'site-understood',
      title: 'What we understood',
      surface: 'app',
      view: 'UnderstoodView',
      props: understood,
    },
    {
      key: 'site-understood-no-name',
      title: 'What we understood · no name yet',
      surface: 'app',
      view: 'UnderstoodView',
      props: { ...understood, name: '', source: 'questions' },
    },
    {
      key: 'three-questions',
      title: 'A few questions · site can’t be read',
      surface: 'app',
      view: 'QuestionsView',
      props: { ...questions, unreadable: true },
    },
    {
      key: 'questions-name-first',
      title: 'A few questions · the name comes first',
      surface: 'app',
      view: 'QuestionsView',
      props: { ...questions, name: '', what: '', who: '', voice: '' },
    },
    {
      key: 'first-email-to-yourself',
      title: 'First email · ready to send',
      surface: 'app',
      view: 'FirstEmailView',
      props: { ...email, status: 'draft' },
    },
    {
      key: 'first-email-sent',
      title: 'First email · sent, on its way',
      surface: 'app',
      view: 'FirstEmailView',
      props: { ...email, status: 'sent', sentAt: 'Nov 14, 9:02 AM' },
    },
    {
      key: 'first-email-delivered',
      title: 'First email · delivered',
      surface: 'app',
      view: 'FirstEmailView',
      props: { ...email, status: 'delivered', sentAt: 'Nov 14, 9:02 AM' },
    },
    {
      key: 'first-email-failed',
      title: 'First email · failed',
      surface: 'app',
      view: 'FirstEmailView',
      props: { ...email, status: 'failed' },
    },
    {
      key: 'home-next-steps',
      title: 'Home · next: bring in your people',
      surface: 'app',
      view: 'ShellHomeView',
      props: { ...home, balance: usd(READ), siteRead: true, emailSent: true, next: 'people' },
    },
    ...peopleScenes,
    ...shellScenes,
    ...consoleScenes,
    ...showcase,
  ],
  flows: [
    ...peopleFlows,
    ...shellFlows,
    ...consoleFlows,
    {
      key: 'first-five-minutes',
      title: 'The first five minutes',
      steps: [
        { scene: 'sign-up-and-workspace', caption: 'Get started: Google, Apple or an email code.' },
        { scene: 'read-the-website', caption: 'Paste your website.' },
        { scene: 'site-understood', caption: 'What we understood; fix one word.' },
        { scene: 'first-email-to-yourself', caption: 'The welcome email, and its cost first.' },
        { scene: 'first-email-sent', caption: 'Sent: on its way, with the footer.' },
        { scene: 'home-next-steps', caption: 'Home says what is next.' },
      ],
    },
    {
      key: 'site-cant-be-read',
      title: 'The site can’t be read',
      steps: [
        { scene: 'website-offline', caption: 'No connection: we say so.' },
        { scene: 'three-questions', caption: 'A few questions instead; nothing is charged.' },
        { scene: 'first-email-failed', caption: 'A failed send says nothing was charged.' },
      ],
    },
  ],
});
