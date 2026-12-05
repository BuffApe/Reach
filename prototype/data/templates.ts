/**
 * Templates (C-069): one template for every purpose, with versions, the variables it fills from the
 * person and the event, and the last message sent from each (from `sends.ts`). Made up, never real.
 */
import { lastSent } from './sends.ts';
export type Purpose = 'sales' | 'newsletter' | 'transactional' | 'support' | 'updates';
export const PURPOSES: readonly Purpose[] = [
  'sales',
  'newsletter',
  'transactional',
  'support',
  'updates',
];

export interface VersionRec {
  n: number;
  subject: string;
  body: string;
  at: string;
}

export interface TemplateRec {
  id: string;
  purpose: Purpose;
  name: string;
  /** The line it sends from. */
  line: string;
  /** Her product starts it: an API call, a webhook or the SDK. */
  trigger?: 'api' | 'webhook' | 'sdk';
  /** Whether her product is connected, and how long ago it last told us something (minutes). */
  link?: { connected: boolean; agoMinutes?: number };
  /** The last message sent from it, and how many in thirty days. */
  last?: { to: string; at: string; count: number };
  versions: VersionRec[];
}

const v = (n: number, at: string, subject: string, body: string): VersionRec => ({
  n,
  at,
  subject,
  body,
});

const written: Omit<TemplateRec, 'last'>[] = [
  {
    id: 'intro',
    purpose: 'sales',
    name: 'Intro to a lead',
    line: 'hello@lumennotes.example',
    versions: [
      v(
        1,
        '2026-11-14T15:30:00Z',
        'A quick hello',
        'Hi {first name}, I built Lumen Notes so notes sort themselves. Want to try it?',
      ),
    ],
  },
  {
    // Sent after the trial has ended, so it says so: never "ends in two days".
    id: 'trial-nudge',
    purpose: 'sales',
    name: 'Trial ended',
    line: 'hello@lumennotes.example',
    versions: [
      v(
        1,
        '2026-11-14T15:00:00Z',
        'Your trial has ended',
        'Hi {first name}, your {plan name} trial has ended. Your notes are all still here: pick a plan and carry on where you left off. Reply if you want a hand choosing.',
      ),
    ],
  },
  {
    // The second email, days later: its own subject and words.
    id: 'trial-follow-up',
    purpose: 'sales',
    name: 'Trial follow-up',
    line: 'hello@lumennotes.example',
    versions: [
      v(
        1,
        '2026-11-14T15:10:00Z',
        'Still thinking it over?',
        'Hi {first name}, your trial ended a few days ago. If something got in the way, reply and tell me. I read every reply myself.',
      ),
    ],
  },
  {
    // Not sent yet: the workspace is new, and her first newsletter hasn't gone.
    id: 'monthly',
    purpose: 'newsletter',
    name: 'Monthly notes',
    line: 'hello@lumennotes.example',
    versions: [
      v(
        1,
        '2026-11-14T15:20:00Z',
        'What changed in {product}',
        'Hi {first name}, here is what changed this month in {product}.',
      ),
    ],
  },
  {
    id: 'receipt',
    purpose: 'transactional',
    name: 'Receipt',
    line: 'billing@lumennotes.example',
    trigger: 'webhook',
    link: { connected: true, agoMinutes: 6 },
    versions: [
      v(
        1,
        '2026-11-14T13:56:00Z',
        'Your receipt',
        'Hi {first name}, thanks. You paid {order total}.',
      ),
      v(
        2,
        '2026-11-16T15:00:00Z',
        'Your receipt from {product}',
        'Hi {first name}, thanks for your order. You paid {order total}.',
      ),
    ],
  },
  {
    id: 'reset',
    purpose: 'transactional',
    name: 'Password reset',
    line: 'support@lumennotes.example',
    trigger: 'api',
    // Her product has its key, and has not asked for a reset yet (C-137): none has gone.
    link: { connected: true },
    versions: [
      v(
        1,
        '2026-11-14T13:56:00Z',
        'Reset your password',
        'Hi {first name}, use this link to choose a new password: {reset link}',
      ),
    ],
  },
  {
    id: 'code',
    purpose: 'transactional',
    name: 'Login code',
    line: 'codes@lumennotes.example',
    trigger: 'sdk',
    link: { connected: true, agoMinutes: 2 },
    versions: [
      v(
        1,
        '2026-11-14T13:56:00Z',
        'Your login code',
        'Your code is {code}. It works for ten minutes.',
      ),
    ],
  },
  {
    id: 'refund',
    purpose: 'support',
    name: 'Refund reply',
    line: 'support@lumennotes.example',
    versions: [
      v(
        1,
        '2026-11-14T16:00:00Z',
        'About your refund',
        'Hi {first name}, I am sorry about that. I have sent your refund of {order total}.',
      ),
    ],
  },
  {
    id: 'welcome',
    purpose: 'updates',
    name: 'Welcome',
    line: 'hello@lumennotes.example',
    versions: [
      v(
        1,
        '2026-11-14T13:55:00Z',
        'Welcome to {product}',
        'Hi {first name}, welcome. Reply to this email and I will read it myself.',
      ),
    ],
  },
  {
    id: 'thanks',
    purpose: 'updates',
    name: 'Thank-you',
    line: 'hello@lumennotes.example',
    versions: [
      v(
        1,
        '2026-11-14T13:57:00Z',
        'Thank you, {first name}',
        'Hi {first name}, thank you for choosing {product}. Reply if you need anything.',
      ),
    ],
  },
  {
    id: 'dark-mode',
    purpose: 'updates',
    name: 'Dark mode email',
    line: 'hello@lumennotes.example',
    versions: [
      v(
        1,
        '2026-11-15T15:00:00Z',
        'Dark mode is here',
        'Hi {first name}, you can now switch {product} to dark mode in Settings.',
      ),
    ],
  },
  {
    id: 'csv-live',
    purpose: 'updates',
    name: 'The CSV export is live',
    line: 'hello@lumennotes.example',
    versions: [
      v(
        1,
        '2026-11-17T15:00:00Z',
        'The CSV export is live',
        'Hi {first name}, you can now export every note as one CSV file.',
      ),
    ],
  },
];

/** Every template, with the last message sent from it as the sends list has it (none if none went). */
export const templates: TemplateRec[] = written.map((x) => {
  const last = lastSent(x.id);
  return last ? { ...x, last } : x;
});

/** What a variable is filled with in a preview: the sample person and event. Empty means no value. */
export const sampleData: Record<string, string> = {
  'first name': 'Dana',
  'order total': '$24.00',
  'reset link': 'https://lumennotes.example/reset/k7Qm',
  code: '482913',
  product: 'Lumen Notes',
  'plan name': '',
};

/** Where a variable's value comes from: the person's record, the event her product sent, or her site profile. */
export type VariableSource = 'person' | 'event' | 'business';
const SOURCES: Record<string, VariableSource> = {
  'first name': 'person',
  'plan name': 'person',
  'order total': 'event',
  'reset link': 'event',
  code: 'event',
  product: 'business',
};
export const sourceOf = (name: string): VariableSource | undefined => SOURCES[name];

export type VariableKind = 'filled' | 'empty' | 'unknown';

/** The variables written in a body as {name}, in order, once each, with how they would fill. */
export function variablesOf(text: string): { name: string; state: VariableKind; value: string }[] {
  const names = [...text.matchAll(/\{([^{}]+)\}/g)].map((m) => (m[1] ?? '').trim());
  return [...new Set(names)].map((name) => {
    const value = sampleData[name];
    return {
      name,
      value: value ?? '',
      state: value === undefined ? 'unknown' : value === '' ? 'empty' : 'filled',
    };
  });
}

/** A body with its variables filled from the sample person; an empty or unknown one is left as written. */
export const fillSample = (text: string, fallback = ''): string =>
  text.replace(/\{([^{}]+)\}/g, (all, name: string) => {
    const value = sampleData[name.trim()];
    return value || (value === '' && fallback.trim() !== '' ? fallback.trim() : all);
  });

export const templateById = (id: string): TemplateRec | undefined =>
  templates.find((x) => x.id === id);
