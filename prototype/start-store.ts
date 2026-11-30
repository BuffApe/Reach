/**
 * The first five minutes of the prototype's store: signing in, reading the website (or answering
 * three questions), what was understood, and the first email to herself. Pure like the rest; the
 * page and its types stay in `store.ts`.
 */
import { siteEntry } from './data/balance.ts';
import {
  maya,
  answers as sampleAnswers,
  siteProfile,
  siteReadCostCents,
  starterBalanceCents,
} from './data/maya.ts';
import type { Action, Answers, GetStarted, Page, Profile } from './store.ts';

/** The form before anyone types. */
export const emptyGetStarted: GetStarted = {
  step: 'choose',
  email: '',
  code: '',
  wrongCode: false,
  resent: false,
};

const START = [
  'provider',
  'choose-email',
  'email',
  'send-code',
  'code',
  'confirm-code',
  'resend-code',
  'url',
  'read-site',
  'no-website',
  'answer',
  'finish-questions',
  'fix-line',
  'fix-profile',
  'confirm-profile',
  'send-first-email',
] as const;

/** The actions of the first five minutes. */
export type StartAction = Extract<Action, { type: (typeof START)[number] }>;

export const isStart = (a: Action): a is StartAction =>
  (START as readonly string[]).includes(a.type);

/** The made-up address that can't be read, so the variant is playable by typing it. */
const UNREADABLE = /unreadable\.example/i;

/** The profile Reach builds from the three answers. */
function profileFromAnswers(a: Answers): Profile {
  return {
    // The name she typed, never a stand-in like "Your business" (C-108).
    businessName: a.name.trim(),
    line: a.what.trim(),
    tone: a.voice.trim(),
    questions: siteProfile.questions,
    source: 'questions',
    edited: false,
  };
}

/** Signed in: a workspace exists, with the $2.00 starter credit, on to the website. */
function signedIn(page: Page, email: string): Page {
  return {
    ...page,
    screen: 'website',
    signedIn: true,
    email,
    balance: starterBalanceCents,
    getStarted: emptyGetStarted,
  };
}

export function reduceStart(page: Page, action: StartAction): Page {
  switch (action.type) {
    case 'provider':
      return signedIn(page, maya.email);
    case 'choose-email':
      return { ...page, getStarted: { ...page.getStarted, step: 'email' } };
    case 'email':
      return { ...page, getStarted: { ...page.getStarted, email: action.email } };
    case 'send-code':
      return { ...page, getStarted: { ...page.getStarted, step: 'code', wrongCode: false } };
    case 'code':
      return { ...page, getStarted: { ...page.getStarted, code: action.code, resent: false } };
    case 'resend-code':
      return {
        ...page,
        getStarted: { ...page.getStarted, code: '', wrongCode: false, resent: true },
      };
    case 'confirm-code':
      if (page.getStarted.code !== maya.code)
        return { ...page, getStarted: { ...page.getStarted, wrongCode: true } };
      return signedIn(page, page.getStarted.email.trim() || maya.email);
    case 'url':
      return { ...page, url: action.url };
    case 'read-site':
      // No connection: the three questions are the way on, and nothing is read.
      if (page.net === 'offline') return { ...page, screen: 'questions' };
      // A site that can't be read: say so, charge nothing, ask the three questions.
      if (page.unreadable || UNREADABLE.test(page.url))
        return { ...page, screen: 'questions', unreadable: true };
      // Read: the cost is drawn from the starter credit (Q1, Q2). The first read is her history's
      // "Reading your website"; reading it again from Your business is a line of its own.
      return {
        ...page,
        screen: 'understood',
        profile: { ...siteProfile, source: 'website' },
        balance: page.balance - siteReadCostCents,
        funds:
          page.profile?.source === 'website'
            ? {
                ...page.funds,
                extra: [
                  ...page.funds.extra,
                  { ...siteEntry, id: `e-site-${page.funds.extra.length + 1}`, at: page.now },
                ],
              }
            : page.funds,
      };
    case 'no-website':
      return { ...page, screen: 'questions' };
    case 'answer':
      return { ...page, answers: { ...page.answers, [action.field]: action.value } };
    case 'finish-questions':
      return {
        ...page,
        screen: 'understood',
        profile: profileFromAnswers(page.answers.what ? page.answers : sampleAnswers),
      };
    case 'fix-line':
      return page.profile
        ? { ...page, profile: { ...page.profile, line: action.line, edited: true } }
        : page;
    case 'fix-profile':
      return page.profile
        ? { ...page, profile: { ...page.profile, [action.field]: action.value, edited: true } }
        : page;
    case 'confirm-profile':
      // A re-read ends back on Your business; the first time, it goes on to the first email.
      if (page.rereading) return { ...page, screen: 'business', rereading: false };
      return { ...page, screen: 'first-email', firstEmail: { status: 'draft' } };
    case 'send-first-email':
      // Offline: it didn't go, nothing was charged, and she can try again.
      if (page.net === 'offline') return { ...page, firstEmail: { status: 'failed' } };
      return { ...page, firstEmail: { status: 'sent', sentAt: '2026-11-14T14:02:00Z' } };
  }
}
