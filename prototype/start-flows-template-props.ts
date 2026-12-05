// The emails and the person behind C-136's scenes: Maya's welcome to the list and her thank-you
// for paying, each filled from who started it (Priya joining, Tomas's payment read from Stripe)
// with the start's own names in C-135's picker, and Priya as a person at once, from the waitlist.
// Built with the app's English words over the sample. Sample text, in English.
import { whenShort } from '../apps/app/src/screens/inbox-words.ts';
import type { TemplateVariable, VariableGroup } from '../apps/app/src/screens/TemplateView.tsx';
import { workspace } from './data/maya.ts';
import { hueFor } from './data/people.ts';
import { lastEvents, type ProductEvent } from './data/product-data.ts';
import {
  lastPayment,
  paidThanks,
  WAITLIST_WELCOME,
  WELCOME_NAME,
  waitlister,
  welcomeTemplate,
} from './data/start-flows.ts';
import { waitlistWords } from './data/waitlist.ts';
import { kindEn, kindOptionsEn } from './kind-words-en.ts';
import { clock, pickerOf } from './product-data-props.ts';
import { shell, tap } from './scene-kit.ts';
import { person } from './scenes-list.ts';
import { template } from './scenes-templates.ts';
import { c, pages, paidFlow } from './start-flows-scene-props.ts';
import { pickerFor } from './start-vars.ts';
import { amountText } from './stripe-payments-props.ts';

const { t } = c;

/** Tomas's payment as an event of hers: it carries his name; its plan and total are Stripe's. */
const tomasPaid: ProductEvent = {
  id: lastPayment.id,
  name: 'order_paid',
  who: lastPayment.who,
  at: lastPayment.at,
  properties: {},
};

/** Priya joining: the page knows her first name and her email, nothing more. */
const priyaJoined: ProductEvent = {
  id: waitlister.id,
  name: 'waitlist_joined',
  who: waitlister.first,
  at: waitlister.at,
  properties: {},
};

/** The picker's person is Priya as the join knows her: no last name, her own email. */
const asJoined = (groups: VariableGroup[]): VariableGroup[] =>
  groups.map((g) =>
    g.id !== 'person'
      ? g
      : {
          ...g,
          items: g.items.map((x) => (x.name === 'email' ? { ...x, example: waitlister.email } : x)),
        },
  );

/** One variable, filled, with where it comes from and an example; its own fallback. */
const filled = (name: string, value: string, source: string, fallback = ''): TemplateVariable => ({
  name,
  state: 'filled',
  value,
  source: t('app.tpl.var.line', { source, example: value }),
  fallback,
});

const day = (at: string) =>
  new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: workspace.timeZone }).format(
    Date.parse(at),
  );

/** "Welcome to the list", filled from Priya joining: her first name ("there" without one), her place. */
export function welcomeEmail(picking: boolean) {
  const v = welcomeTemplate.versions[0] ?? { subject: '', body: '' };
  const place = c.fmt(waitlister.place);
  const fill = (text: string) =>
    text.replaceAll('{first name}', waitlister.first).replaceAll('{position}', place);
  return {
    ...template,
    name: welcomeTemplate.name,
    subject: v.subject,
    body: v.body,
    variables: [
      filled('first name', waitlister.first, t('app.tpl.source.person'), 'there'),
      filled('position', place, t('app.tpl.source.waitlist')),
    ],
    line: welcomeTemplate.line,
    facts: undefined,
    usedBy: WELCOME_NAME,
    saveNote: t('app.tpl.saveNote.flows', { flows: WELCOME_NAME }),
    versions: [{ n: 1, at: day(waitlister.at), current: true }],
    previewSubject: fill(v.subject),
    // Said in words: Reach's own key for a join stays out of her sentences.
    previewFrom: t('app.tpl.previewFrom.waitlist', {
      who: waitlister.first,
      time: clock('en', waitlister.at),
    }),
    // The person the picker shows is who joined: Priya, by her first name.
    picker: asJoined(
      pickerFor(pages.welcomed(), c, WAITLIST_WELCOME, pickerOf(c, [priyaJoined, ...lastEvents])),
    ),
    picking,
    onInsert: tap,
    onVariableFallback: tap,
  };
}

/** The thank-you's new words, filled from Tomas's payment: "Thanks, Tomas, you're on Pro". */
export function paidEmail(picking: boolean) {
  const first = lastPayment.who.split(' ')[0] ?? '';
  const paid = t('app.tpl.source.stripe');
  const total = amountText(lastPayment.amount, lastPayment.currency, 'en');
  return {
    ...template,
    name: 'Thank-you',
    subject: paidThanks.subject,
    body: paidThanks.body,
    variables: [
      filled('first name', first, t('app.tpl.source.person'), 'there'),
      filled('plan', lastPayment.plan, paid),
      filled('order total', total, paid),
    ],
    line: 'hello@lumennotes.example',
    facts: undefined,
    usedBy: 'Thank someone who pays',
    saveNote: t('app.tpl.saveNote.flows', { flows: 'Thank someone who pays' }),
    versions: [
      { n: 1, at: 'Nov 14, 2026', current: false },
      { n: 2, at: day(lastPayment.at), current: true },
    ],
    previewSubject: paidThanks.subject
      .replaceAll('{first name}', first)
      .replaceAll('{plan}', lastPayment.plan),
    // Stripe's payment, said as one: its own key stays out, so it never reads as her product's.
    previewFrom: t('app.tpl.previewFrom.stripe', {
      who: lastPayment.who,
      time: clock('en', lastPayment.at),
    }),
    // The person the picker shows is whom Stripe's payment was about: Tomas.
    picker: pickerFor(paidFlow(), c, 'thanks', pickerOf(c, [tomasPaid, ...lastEvents])),
    picking,
    onInsert: tap,
    onVariableFallback: tap,
  };
}

/** The page's clock when Priya confirmed: the waitlist a week on. */
const weekOn = pages.welcomed().now;

/**
 * Priya, a person the moment she confirmed: a first name and an email, from her waitlist, New,
 * her time zone Maya's until we know hers, and what she agreed to: waitlist emails only, from its
 * page, at the hour (today's moment says no day, PC-17).
 */
export const waitlistPerson = () => ({
  ...shell,
  ...person,
  name: waitlister.first,
  hue: hueFor(waitlister.first),
  email: waitlister.email,
  phone: undefined,
  tags: [],
  kind: { id: 'new', label: kindEn('new'), options: kindOptionsEn },
  origin: t('app.origin.waitlist', { detail: waitlistWords.product }),
  zone: 'Eastern Time',
  zoneFrom: t('app.zone.business'),
  since: undefined,
  recent: undefined,
  consent: [
    {
      channel: t('app.channel.email'),
      consent: 'agreed',
      consentLabel: t('app.starts.consent.label'),
      source: t('app.starts.consent.waitlist', {
        date: whenShort('en', waitlister.at, Date.parse(weekOn), workspace.timeZone),
      }),
    },
  ],
  grid: undefined,
  mergeWith: undefined,
  mergeName: undefined,
  mergeEmail: undefined,
});
