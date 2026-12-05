/**
 * Waitlist and payments start flows (C-136): what can start a flow and where each comes from, what
 * each brings to its emails, the payment Reach read from Stripe last (test mode), the person her
 * waitlist made, and the two flows that answer them. Made up, never real; example domains only.
 */
import { PAYMENTS_EVERY_MINUTES } from '../../apps/app/src/screens/payments-every.ts';
import type { FlowRec, Source, StepRec } from './flow-types.ts';
import { NOW } from './ledger.ts';
import type { VersionRec } from './templates.ts';
import { RECENT_EVENTS } from './timing.ts';
import { lineTop, WAITLIST_WEEK, waitlistWords } from './waitlist.ts';

/** Where a start comes from: her list, her waitlist page, Stripe, or her product's events. */
export type StartFrom = 'people' | 'waitlist' | 'stripe' | 'product';

export interface StartRec {
  /** `list`, `waitlist_joined`, `stripe:<event>` or `product:<event>`. */
  id: string;
  from: StartFrom;
  /** The event it records, by name; her list has none. */
  event?: string;
  /** The properties it brings to the flow's emails, by name. */
  brings: readonly string[];
  /** Who gets in, in her words, as a flow's summary says it. */
  entry: string;
  /** Its step in her recipe, as the list of flows reads it back. */
  step: string;
}

/** The starts Reach itself and Stripe give, in the picker's order. */
export const STARTS: readonly StartRec[] = [
  {
    id: 'list',
    from: 'people',
    brings: [],
    entry: 'Anyone who joins your list from now on',
    step: 'Someone joins your list',
  },
  {
    id: 'waitlist_joined',
    from: 'waitlist',
    event: 'waitlist_joined',
    // Who referred them, when a friend's link brought them; empty when nobody did.
    brings: ['position', 'waitlist', 'referred_by'],
    entry: 'Anyone who joins your waitlist from now on',
    step: 'Someone joins your waitlist',
  },
  {
    id: 'stripe:order_paid',
    from: 'stripe',
    event: 'order_paid',
    brings: ['plan', 'order_total'],
    entry: 'Anyone who pays you in Stripe',
    step: 'Stripe says they paid',
  },
  {
    id: 'stripe:trial_ended',
    from: 'stripe',
    event: 'trial_ended',
    brings: ['plan'],
    entry: 'Anyone whose trial ends in Stripe',
    step: 'A trial ends in Stripe',
  },
  {
    id: 'stripe:subscription_ended',
    from: 'stripe',
    event: 'subscription_ended',
    brings: ['plan'],
    entry: 'Anyone whose subscription ends in Stripe',
    step: 'A subscription ends in Stripe',
  },
];

/** A start her product gives: one of the events it sent lately, by name. */
export const productStart = (event: string): StartRec => ({
  id: `product:${event}`,
  from: 'product',
  event,
  brings: [],
  entry: `Anyone your product says ${event} for, from now on`,
  step: `Your product sends ${event}`,
});

/** Her product's starts: its last events, and the one a flow already starts from. */
export const productStarts = (own?: string): StartRec[] =>
  [...new Set([...RECENT_EVENTS, ...(own ? [own] : [])])].map(productStart);

/** Any start by id. */
export const startById = (id: string): StartRec | undefined =>
  STARTS.find((s) => s.id === id) ??
  (id.startsWith('product:') ? productStart(id.slice('product:'.length)) : undefined);

/** The start a flow's people come from, as its source says it (before C-136 kept a start). */
export function startOfSource(s: Source): string {
  if (s.kind === 'list') return 'list';
  if (s.kind === 'waitlist') return 'waitlist_joined';
  if (s.kind === 'stripe') return `stripe:${s.event ?? 'order_paid'}`;
  return `product:${s.event ?? ''}`;
}

/** Where a start's people come from, once she picks it: Stripe's only while it is connected. */
export function sourceOfStart(id: string, stripeOn: boolean): Source {
  const s = startById(id);
  if (!s || s.from === 'people') return { kind: 'list', connected: true };
  if (s.from === 'waitlist') return { kind: 'waitlist', event: s.event, connected: true };
  if (s.from === 'stripe') return { kind: 'stripe', event: s.event, connected: stripeOn };
  return { kind: 'event', event: s.event, connected: RECENT_EVENTS.includes(s.event as never) };
}

/**
 * The payment Reach read last from Maya's Stripe account, 3 minutes ago: Tomas Rivera paid for Pro.
 * Test-mode ids only; the amount is in its own currency's smallest unit.
 */
export const lastPayment = {
  id: 'evt_test_1QpZ7mLumen0000Paid',
  type: 'invoice.paid',
  customer: 'cus_test_Tr5Rivera0001',
  who: 'Tomas Rivera',
  email: 'tomas.rivera@example.com',
  plan: 'Pro',
  amount: 2400,
  currency: 'USD',
  at: '2026-11-18T09:17:00Z',
} as const;

/** How often Reach reads her account's new events, in minutes. */
export const READ_EVERY = PAYMENTS_EVERY_MINUTES;

/** The person her waitlist made at once: a first name and an email, nothing else. */
export const waitlister = {
  id: 'p-waitlist-priya',
  first: 'Priya',
  email: 'priya.raman@example.com',
  /** When she confirmed her place: a minute before now, a week after the waitlist went on. */
  at: '2026-11-25T09:19:00Z',
  /** Her place: the next after the week's confirmed line. */
  place: WAITLIST_WEEK.confirmed + 1,
};

export const WAITLIST_WELCOME = 'waitlist-welcome';

const v = (n: number, subject: string, body: string): VersionRec => ({ n, at: NOW, subject, body });

/** Maya's welcome to the list, greeting them by name with their place in line. */
export const welcomeTemplate = {
  id: WAITLIST_WELCOME,
  purpose: 'transactional' as const,
  name: 'Welcome to the list',
  line: 'hello@lumennotes.example',
  versions: [
    v(
      1,
      'You’re on the list, {first name}',
      'Hi {first name}, you’re number {position} on the Lumen Notes for Teams list. Each friend who confirms with your link moves you up 5 places.\n\nMaya',
    ),
  ],
};

/** "Thanks, {first name}, you're on {plan}": the thank-you's second version, for Stripe's payments. */
export const paidThanks = v(
  2,
  'Thanks, {first name}, you’re on {plan}',
  'Hi {first name}, thanks for paying. Your {plan} plan is on, and Stripe sends your receipt for {order total}.\n\nMaya',
);

/** Each template's own fallbacks: "there" when they gave no first name. */
export const START_FALLBACKS: Record<string, Record<string, string>> = {
  [WAITLIST_WELCOME]: { 'first name': 'there' },
  thanks: { 'first name': 'there' },
};

/** Its first step: what starts it, kept as her pick (C-136). */
const when = (start: string): StepRec => ({
  id: 'when',
  kind: 'when',
  text: startById(start)?.step ?? '',
  start,
});

/** The welcome's name in her flows: it says which waitlist, so it isn't "Welcome new people". */
export const WELCOME_NAME = `Welcome to the ${waitlistWords.product} waitlist`;

/**
 * Welcome them when they join: made on when she turns it on from the waitlist's page (off when it
 * is only opened), already set to start when someone joins her waitlist. The welcome is about the
 * list they joined, so it goes to everyone it is for.
 */
export const welcomeFlow = (status: FlowRec['status'] = 'off'): FlowRec => ({
  id: WAITLIST_WELCOME,
  name: WELCOME_NAME,
  status,
  steps: [
    when('waitlist_joined'),
    {
      id: 'mail',
      kind: 'do',
      act: 'send',
      text: 'Send the welcome to the list',
      template: WAITLIST_WELCOME,
      line: 'hello@lumennotes.example',
    },
  ],
  entry: 'Anyone who joins your waitlist from now on',
  exit: 'Stops after the welcome',
  stopsFor: [],
  source: { kind: 'waitlist', event: 'waitlist_joined', agoMinutes: 1, connected: true },
  finished: 0,
  replied: 0,
  sent: 0,
  people: [],
  holds: 0,
  template: WAITLIST_WELCOME,
  topic: null,
});

/**
 * The examples a start's properties fill with, as the picker shows them, and whose they are: her
 * place in line and the list's name; who referred someone a friend's link brought (Nadia, the top
 * of the line; nobody referred Priya); Tomas's plan and what he paid.
 */
export const startExamples: Readonly<Record<string, { value: string; who: string }>> = {
  position: { value: String(waitlister.place), who: waitlister.first },
  waitlist: { value: waitlistWords.product, who: waitlister.first },
  referred_by: { value: lineTop[0]?.first ?? '', who: '' },
  plan: { value: lastPayment.plan, who: lastPayment.who },
};

/** A start's property as an example, in her language: an amount in its own currency, through Intl. */
export function startExample(name: string, locale: string) {
  if (name !== 'order_total') return startExamples[name];
  const money = { style: 'currency', currency: lastPayment.currency } as const;
  const value = new Intl.NumberFormat(locale, money).format(lastPayment.amount / 100);
  return { value, who: lastPayment.who };
}
