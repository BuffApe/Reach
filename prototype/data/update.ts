/**
 * Journey 2, "Maya tells her beta users something" (C-013 to C-016): what she types, the release
 * note she pastes, the draft the AI writes from it (sample, nothing live), what a send costs and
 * how it did. Made up, never real.
 */
import { markupPercent } from './balance.ts';
import { replies } from './replies.ts';
import { everyone, zonesOf } from './roster.ts';
import { updateSend } from './sends.ts';

/** What she types in "What do you want to tell people?". */
export const intentSample = 'Tell my beta users the CSV export is live.';

/** The release note she pastes; the AI drafts from it, her product's voice and the site profile. */
export const releaseNote =
  'CSV export is live. Export every note as one file from Settings, to back it up or move it.';

/** The AI's draft, in her product's voice: story first, one ask, a line to reply to. */
export const draft = {
  subject: 'The CSV export is live',
  body: "Hi there,\n\nSome of you asked for a way to take your notes with you, so here it is: you can now export every note as one CSV file, from Settings. Open it in any spreadsheet to back it up, search it, or move your notes somewhere else.\n\nIf anything looks off, reply to this email and I'll look into it myself.",
};

/** Where it goes out from, and how it signs. */
export const line = { address: 'hello@lumennotes.example', signature: 'Maya · Lumen Notes' };

/** The topic and the filter the audience is made of: never a list she keeps. */
export const audience = { tag: 'beta user', topic: 'updates' } as const;

/** Tomorrow, 10 am, in each person's time zone (Q8). */
export const SEND_HOUR = 10;
export const SEND_ON = '2026-11-19T15:00:00Z';

/** The brief's price: the provider's email cost ($0.10 per 1,000, in cents each) plus the markup (20%, Q19). */
export const PROVIDER_CENTS_PER_EMAIL = 10 / 1000;
export const MARKUP = markupPercent / 100;

/**
 * One email, in thousandths of a cent: 12, about $0.0001. Every email costs the same, whatever sends
 * it (an update, the consent ask, a flow, a receipt, a code), so there is one rule.
 */
export const MILLI_PER_EMAIL = Math.round(PROVIDER_CENTS_PER_EMAIL * (1 + MARKUP) * 1000);

/** What `n` emails cost in cents, fraction kept. */
export const exactCents = (n: number): number => (n * MILLI_PER_EMAIL) / 1000;

/**
 * The most `n` emails can take from the balance: what a card shows before it goes. Her emails add
 * up in one running total, and a cent leaves the balance each time it reaches one, so a send takes
 * this much or a cent less, never more.
 */
export const costCents = (n: number): number => Math.ceil((n * MILLI_PER_EMAIL) / 1000);

/** What `n` more emails take when her running total stands at `milli`: each cent it reaches. */
export const takenCents = (milli: number, n: number): number =>
  Math.floor((milli + n * MILLI_PER_EMAIL) / 1000) - Math.floor(milli / 1000);

/** The most people who may never have agreed before the update is not sent at all (a quarter). */
export const tooManyShare = 0.25;

/** The results the next day: delivered, opened, clicked, replies that landed, bounced. */
export const results = {
  sent: updateSend.to.length,
  delivered: 281,
  opened: 142,
  clicked: 36,
  replies: replies.length,
  bounced: 6,
  /** Opens on each of the first four days. */
  byDay: [88, 36, 14, 4],
};

/** Sending pauses above these: bounces above 5 in 100 sent, complaints above 1 in 1,000. */
export const PAUSE_AT = {
  bounced: { n: 5, per: 100 },
  complaints: { n: 1, per: 1000 },
} as const;

/** When bounces and complaints rise: sending is paused, and why. */
export const risky = {
  sent: updateSend.to.length,
  delivered: 244,
  opened: 91,
  clicked: 18,
  replies: 2,
  bounced: 43,
  complaints: 5,
  byDay: [58, 22, 8, 3],
};

/** Drafting with the AI is metered on the balance, apart from what sending costs. */
export const DRAFT_CENTS = 1;

/** Where the audience's time zones come from: her file, phone area codes, or her own. */
const zoned = zonesOf(everyone.filter((p) => updateSend.to.includes(p.id)));
export const zones = { file: zoned.file, area: zoned['area-code'], business: zoned.business };

/** The first and last hour, in her time, when 10 AM arrives somewhere (London first, Pacific last). */
export const FIRST_HOUR = 5;
export const LAST_HOUR = 13;

/** Quiet hours, local to each person: nobody gets a send from 9 PM to 8 AM. */
export const QUIET = { from: 21, to: 8 };

/** How long Reach keeps trying when the email provider is down. */
export const RETRY_HOURS = 24;

/** When the results were last updated; opens and clicks keep arriving for a few days. */
export const UPDATED_AT = '2026-11-22T14:00:00Z';

/** Addresses Reach stops emailing after a bounce or a spam mark, so Resume never sends to them. */
export const suppressed = risky.bounced + risky.complaints;

/** The ways to open a count into the people behind it. */
export type ListKind =
  | 'recipients'
  | 'unagreed'
  | 'fatigued'
  | 'opened'
  | 'clicked'
  | 'replied'
  | 'bounced'
  | 'spam';

/** Some of the people behind a count, by name: the rest are counted. `note` names the reason. */
export const named: Record<
  Exclude<ListKind, 'recipients' | 'unagreed'>,
  { who: string; note: string }[]
> = {
  fatigued: [
    { who: 'Ines Duarte', note: 'fatigued' },
    { who: 'Kofi Mensah', note: 'fatigued' },
  ],
  opened: [
    { who: 'Priya Nair', note: 'opened' },
    { who: 'Marcus Bell', note: 'opened' },
    { who: 'Dana Whitfield', note: 'opened' },
    { who: 'Wen Zhao', note: 'opened' },
  ],
  clicked: [
    { who: 'Priya Nair', note: 'clicked' },
    { who: 'Wen Zhao', note: 'clicked' },
  ],
  // The replies themselves (C-023), in the order they came: one model for both lists.
  replied: replies.map((r) => ({
    who: everyone.find((p) => p.id === r.person)?.name ?? '',
    note: 'replied',
  })),
  bounced: [
    { who: 'Ravi Menon', note: 'gone' },
    { who: 'Sofia Lindqvist', note: 'full' },
  ],
  spam: [{ who: 'Leo Marsh', note: 'spam' }],
};
