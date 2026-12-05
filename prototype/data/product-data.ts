/**
 * Your product's data in every email (C-135): what her product sent this morning with the facts
 * that go with each event, the event she copies, the template that uses those facts and the flow
 * that sends it. Made up: people from her list, example domains only.
 */
import type { PropValue } from '../../apps/app/src/screens/events-example.ts';
import { events } from './people.ts';

/** One event her product sent, with what it carried (at most 20, C-009's limit). */
export interface ProductEvent {
  id: string;
  name: string;
  who: string;
  at: string;
  consent?: string;
  properties: Readonly<Record<string, PropValue>>;
}

const ACCOUNT = 'https://lumennotes.example/account';

/** Two upgrades this morning, before her flow was on: Priya's is the newest. */
export const upgrades: ProductEvent[] = [
  {
    id: '01928c6e-7000-7000-8000-000000000301',
    name: 'upgraded',
    who: 'Priya Nair',
    at: '2026-11-18T09:16:00Z',
    properties: { plan: 'Pro', order_total: '$24.00', link: ACCOUNT },
  },
  {
    id: '01928c6e-7000-7000-8000-000000000302',
    name: 'upgraded',
    who: 'Theo Park',
    at: '2026-11-18T08:52:00Z',
    properties: { plan: 'Team', order_total: '$96.00', seats: 4, link: ACCOUNT },
  },
];

/** Once her flow was on: Wen's upgrade came without its plan, so her email waits. */
export const planless: ProductEvent = {
  id: '01928c6e-7000-7000-8000-000000000303',
  name: 'upgraded',
  who: 'Wen Zhao',
  at: '2026-11-18T09:18:00Z',
  properties: { order_total: '$24.00', link: ACCOUNT },
};

/** What C-009's events carried, by id: the order's total and number, and how long the trial was. */
const carried: Record<string, Readonly<Record<string, PropValue>>> = {
  '01928c6e-7000-7000-8000-000000000205': { order_total: '$24.00', order: 'A-1042' },
  '01928c6e-7000-7000-8000-000000000206': { trial_days: 14 },
};

const newest = (a: ProductEvent, b: ProductEvent) => Date.parse(b.at) - Date.parse(a.at);

/** Her product's last events, newest first: the upgrades among the ones it sent before. */
export const lastEvents: ProductEvent[] = [
  ...upgrades,
  ...events.received.map((e) => ({ ...e, properties: carried[e.id] ?? {} })),
].sort(newest);

/** The same, once Wen's upgrade came in after her flow went on. */
export const lastEventsHeld: ProductEvent[] = [planless, ...lastEvents];

/** The person the newest upgrade is about: the example the picker and the preview read. */
export const priya = {
  first: 'Priya',
  last: 'Nair',
  full: 'Priya Nair',
  email: 'priya.nair@example.com',
};

/** The event she copies: Priya's upgrade, as her product sends it. */
export const exampleEvent = {
  name: 'upgraded',
  person: { name: priya.full, email: priya.email },
  properties: upgrades[0]?.properties ?? {},
};

/** Her template for upgrades, its fallbacks (none but "there"), and the flow that sends it. */
export const thanks = {
  id: 'upgrade',
  name: 'Thanks for upgrading',
  subject: 'Your {plan} plan is on',
  body: 'Thanks for upgrading to {plan}, {first name}. Your receipt for {order total} is below.\n\nYour account: {link}',
  line: 'billing@lumennotes.example',
  fallbacks: { 'first name': 'there' } as Record<string, string>,
  flow: 'upgrade',
  flowName: 'Thanks for upgrading',
  /** When she turned the flow on, a minute before Wen's upgrade. */
  onAt: '2026-11-18T09:17:00Z',
};

/** The four emails a flow had before her own templates (C-068), as her templates name them. */
export const READY_MADE = ['welcome', 'trial-nudge', 'trial-follow-up', 'thanks'] as const;
