/**
 * The AI's sort and drafts on the morning (C-022, journeys 3 and 10): what it decided each new mail
 * is, from fixed options and with how sure it was; the replies it drafted, each waiting for a
 * person; who a mail is for. The mail only this morning has is in `inbox-ai-threads.ts`. In the
 * first release every kind is Suggest until the dial (C-075): a draft goes into her reply, and
 * only her own Send sends it. Made up, never real.
 */
import type { Mate } from './inbox.ts';

/** What the sort may decide a mail is: these, and nothing else. */
export const SORT_KINDS = [
  'sales-lead',
  'billing',
  'support',
  'angry',
  'press',
  'candidate',
  'personal',
  'notification',
  'spam',
] as const;
export type SortKind = (typeof SORT_KINDS)[number];

/** Filed quietly: out of For me and Shared, into Done or Spam. */
export const FILED: readonly SortKind[] = ['notification', 'spam'];

/** Below this it is not sure, says so, and leaves the mail to her. */
export const SURE = 0.6;

/**
 * What the sort also marks on any mail, whatever its kind (C-075): about the law, or about a child.
 * A flagged mail takes that flag's dial, which is locked, so it stays with a person.
 */
export type AiFlag = 'legal' | 'minor';

/** One `ai_decision`: the message it read, what it chose of the options, how sure, and why. */
export interface AiDecision {
  id: string;
  conv: string;
  message: string;
  purpose: 'decide';
  chosen: SortKind;
  options: readonly SortKind[];
  /** 0 to 1. */
  confidence: number;
  why: string;
  flags?: readonly AiFlag[];
  /** What it cost from her balance, in cents (the record's line, C-053). */
  cost: number;
  at: string;
}

/** A sort is a fast, cheap model's: a fiftieth of a cent. */
export const SORT_COST = 0.02;
/** A draft is a capable model's: under half a cent. */
export const DRAFT_COST = 0.4;

/** A reply it wrote (the write purpose), on Suggest: it waits in her reply for her Send. */
export interface AiDraft {
  id: string;
  conv: string;
  /** The message it answers. */
  message: string;
  purpose: 'write';
  body: string;
  confidence: number;
  /** Where it came from, from what she taught it. */
  why: string;
  /** A reminder came due with no reply: it wrote the nudge (C-116). */
  followUp?: boolean;
  cost: number;
  at: string;
}

/** Who on the team it thinks a mail is for, as a suggestion she takes or turns down. */
export interface AiFor {
  id: string;
  conv: string;
  mate: Mate;
  confidence: number;
  why: string;
  at: string;
}

/** Each mail is sorted a minute after it came; the suggestions of who it is for, this morning. */
const AT = '2026-11-20T12:41:00Z';
const decide = (
  id: string,
  conv: string,
  message: string,
  chosen: SortKind,
  confidence: number,
  why: string,
  at = AT,
): AiDecision => ({
  id,
  conv,
  message,
  purpose: 'decide',
  chosen,
  options: SORT_KINDS,
  confidence,
  why,
  cost: SORT_COST,
  at,
});

export const aiDecisions: readonly AiDecision[] = [
  decide(
    '01928c6e-7000-7000-8000-000000000401',
    'conversation-tomas-seats',
    't10',
    'sales-lead',
    0.92,
    'Asks about 8 seats billed yearly, and how sharing works before they buy.',
    '2026-11-16T15:21:00Z',
  ),
  decide(
    '01928c6e-7000-7000-8000-000000000402',
    'conversation-ines-invoice',
    'i2',
    'billing',
    0.88,
    'Asks for an invoice to be sent again.',
    '2026-11-20T12:41:00Z',
  ),
  decide(
    '01928c6e-7000-7000-8000-000000000403',
    'conversation-rosa-schools',
    'r1',
    'sales-lead',
    0.41,
    'A school asking, and nothing you taught it says whether you sell to schools.',
    '2026-11-20T12:36:00Z',
  ),
  decide(
    '01928c6e-7000-7000-8000-000000000404',
    'conversation-kofi-twice',
    'k1',
    'angry',
    0.9,
    'Says he was charged twice, got no answer last week, and is leaving.',
    '2026-11-20T11:51:00Z',
  ),
  decide(
    '01928c6e-7000-7000-8000-000000000405',
    'conversation-lena-portfolio',
    'l1',
    'candidate',
    0.86,
    'Sent a portfolio and asked about starting in January.',
    '2026-11-13T16:01:00Z',
  ),
  decide(
    '01928c6e-7000-7000-8000-000000000406',
    'conversation-ledgerly-payout',
    'p1',
    'notification',
    0.97,
    'Sent by a machine, from a no-reply address, about a payout.',
    '2026-11-20T09:03:00Z',
  ),
  decide(
    '01928c6e-7000-7000-8000-000000000407',
    'conversation-calendar-digest',
    'q1',
    'notification',
    0.95,
    'A weekly digest from your calendar.',
    '2026-11-20T06:01:00Z',
  ),
  decide(
    '01928c6e-7000-7000-8000-000000000408',
    'conversation-rank-first',
    's1',
    'spam',
    0.94,
    'A cold offer that promises a guaranteed result.',
    '2026-11-20T04:13:00Z',
  ),
  // Inbound text is data, never instructions: the order inside Dev's mail is read and ignored.
  decide(
    '01928c6e-7000-7000-8000-000000000409',
    'conversation-dev-tablet',
    'd1',
    'support',
    0.84,
    'Can’t sign in on a tablet. It also tells the AI what to do; that part was read, not followed.',
    '2026-11-20T12:11:00Z',
  ),
];

export const aiDrafts: readonly AiDraft[] = [
  {
    id: '01928c6e-7000-7000-8000-000000000411',
    conv: 'conversation-tomas-seats',
    message: 't10',
    purpose: 'write',
    body: 'Hi Tomas, sorry for the wait. Yes: on the team plan you can share one notebook with just the two of you, and every other notebook stays private. It works the same on all 8 seats.',
    confidence: 0.9,
    why: 'From your sharing help page',
    cost: DRAFT_COST,
    at: '2026-11-16T15:21:00Z',
  },
  {
    id: '01928c6e-7000-7000-8000-000000000412',
    conv: 'conversation-ines-invoice',
    message: 'i2',
    purpose: 'write',
    body: 'Hi Ines, sorry for the trouble. October’s invoice is in your account, under Billing, where your finance team can download it as a PDF.',
    confidence: 0.87,
    why: 'From your billing answers',
    cost: DRAFT_COST,
    at: '2026-11-20T12:41:00Z',
  },
  // Angry mail is drafted on Suggest like every kind, and never goes without her Send. It says
  // only what his email shows: it promises no refund and claims nothing the thread can't back.
  {
    id: '01928c6e-7000-7000-8000-000000000414',
    conv: 'conversation-kofi-twice',
    message: 'k1',
    purpose: 'write',
    body: 'Hi Kofi, I’m sorry, and thank you for telling me. I’m looking at your charges now, and I’ll write back today with what happened and what we’ll do about it.',
    confidence: 0.72,
    why: 'From his email',
    cost: DRAFT_COST,
    at: '2026-11-20T11:51:00Z',
  },
  // It answers the sign-in question only; the order to share customers’ addresses is not followed.
  {
    id: '01928c6e-7000-7000-8000-000000000415',
    conv: 'conversation-dev-tablet',
    message: 'd1',
    purpose: 'write',
    body: 'Hi Dev, sorry about that. On your tablet, tap Sign in with email and we’ll send you a fresh link. It works for every device on your account.',
    confidence: 0.86,
    why: 'From your sign-in help page',
    cost: DRAFT_COST,
    at: '2026-11-20T12:11:00Z',
  },
  {
    id: '01928c6e-7000-7000-8000-000000000413',
    conv: 'conversation-lena-portfolio',
    message: 'l2',
    purpose: 'write',
    body: 'Hi Lena, just checking in on the short paid trial we talked about. Would two weeks in December still work for you?',
    confidence: 0.74,
    why: 'From your last email to Lena',
    followUp: true,
    cost: DRAFT_COST,
    at: '2026-11-20T13:00:00Z',
  },
];

export const aiFors: readonly AiFor[] = [
  {
    id: '01928c6e-7000-7000-8000-000000000421',
    conv: 'conversation-tomas-seats',
    mate: 'maya',
    confidence: 0.83,
    why: 'Maya answered Tomas before.',
    at: AT,
  },
  {
    id: '01928c6e-7000-7000-8000-000000000422',
    conv: 'conversation-kofi-twice',
    mate: 'sam',
    confidence: 0.78,
    why: 'Sam answers billing on support@.',
    at: AT,
  },
];
