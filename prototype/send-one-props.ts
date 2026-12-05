/**
 * Send one email from your product (C-137), as the screens read it: a template's own call to copy
 * (its name, a sample person, its variables as data), how many a template sent from each place
 * with her product's included, and an email her product sent in the person's Recent. The scenes and
 * the prototype's app both build their props here, so they say the same.
 */

import type { PropValue } from '../apps/app/src/screens/events-example.ts';
import { dayTime } from '../apps/app/src/screens/formats.ts';
import { whenShort } from '../apps/app/src/screens/inbox-words.ts';
import type { RecentRow } from '../apps/app/src/screens/PersonRecent.tsx';
import { dataOf, sendExamples } from '../apps/app/src/screens/send-example.ts';
import type { LastSentCard, LastSentRow } from '../apps/app/src/screens/TemplateSend.tsx';
import { perEmail, WORKSPACE_START } from './data/facts.ts';
import { siteProfile, workspace } from './data/maya.ts';
import { SEND_ADDRESS } from './data/product-sends.ts';
import { byId, byName } from './data/roster.ts';
import type { SendRec } from './data/sends.ts';
import { rowTime } from './inbox-format.ts';
import type { Words } from './product-data-props.ts';

/** Who a template's call goes to in its example: the preview's sample person. */
const SAMPLE = byName('Dana Kim');

/**
 * Each example's own key for retries, one her product would make: a reset's token, a code's ask,
 * and for a receipt an invoice paid by bank transfer, which the paid-order flow doesn't cover.
 */
const REFS: Readonly<Record<string, string>> = {
  reset: 'reset-k7Qm',
  code: 'code-ask-2041',
  receipt: 'invoice-1056',
};

/**
 * An example that isn't the sample person's (C-144): a receipt's call is for what the paid-order
 * flow doesn't cover, so it goes to Ravi, a partner who never paid an order, for his invoice paid
 * by bank transfer, an amount no order had. Never Dana's $24.00, which that flow receipted.
 */
const OWN: Readonly<Record<string, { name: string; data: Readonly<Record<string, PropValue>> }>> = {
  receipt: { name: 'Ravi Menon', data: { order_total: '$480.00' } },
};

/** The example's person: the template's own, else the preview's sample person. */
function exampleTo(id: string) {
  const who = byName(OWN[id]?.name ?? '') ?? SAMPLE;
  return { email: who?.email ?? 'dana.kim@example.com', name: who?.name ?? 'Dana Kim' };
}

/** The example's data: each variable's sample value, or the template's own where it has one. */
function exampleData(id: string, variables: readonly { name: string; value: string }[]) {
  const own = OWN[id]?.data ?? {};
  return Object.fromEntries(
    Object.entries(dataOf(variables)).map(([k, v]) => [k, own[k] ?? v] as const),
  );
}

/** "Login code" reads `login-code`: an example's key when it has none of its own. */
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** Who the example sends to and with what, when it isn't the sample person's (a real send's). */
export interface CallOf {
  to: { email: string; name: string };
  data: Readonly<Record<string, PropValue>>;
  idempotencyKey: string;
}

/**
 * A template's own call (C-137): its name, the sample person (or the template's own example's),
 * each variable Reach doesn't fill itself as data with its example value, and its own key for
 * retries; or a real send's person and data (`of`). Her whole key only if she just made one, else
 * `YOUR_KEY`.
 */
export function callFor(
  tpl: { id?: string; name: string; variables: readonly { name: string; value: string }[] },
  newKey?: string,
  of?: CallOf,
) {
  return sendExamples(
    SEND_ADDRESS,
    {
      template: tpl.name,
      to: of?.to ?? exampleTo(tpl.id ?? ''),
      data: of?.data ?? exampleData(tpl.id ?? '', tpl.variables),
      idempotencyKey: of?.idempotencyKey ?? REFS[tpl.id ?? ''] ?? `${slug(tpl.name)}-1`,
    },
    newKey,
  );
}

/** What each email costs, in her language, as the template's cost line says it. */
export const costOf = (locale: string) => perEmail(locale);

/** Who got a send's last email, by name, and when, in her language and her workspace's zone. */
const lastOf = (w: Words, s: SendRec, now: number) => ({
  who: byId(s.to[s.to.length - 1] ?? '')?.name ?? '',
  when: whenShort(w.locale, s.at, now, workspace.timeZone),
});

const count = (list: readonly SendRec[]) => list.reduce((n, s) => n + s.to.length, 0);

/**
 * Last sent: one period for every count on it, since the workspace began, said once at its head;
 * then what her product sent (on a template it can send, "None yet" until it has), then each
 * flow's and any other send of it, each with who got the last one; every count through `Intl`.
 */
export function lastSentOf(
  w: Words,
  template: string,
  sends: readonly SendRec[],
  now: number,
  product: boolean,
): LastSentCard | undefined {
  const { t } = w;
  const fmt = (n: number) => new Intl.NumberFormat(w.locale).format(n);
  const mine = sends.filter((s) => s.template === template);
  const ours = mine.filter((s) => s.from === 'product');
  const newest = [...ours].sort((a, b) => b.at.localeCompare(a.at))[0];
  const label = t('app.tpl.lastSent.product');
  const fromProduct: LastSentRow[] = newest
    ? [
        {
          id: 'product',
          label,
          help: t('app.tpl.lastSent.last', lastOf(w, newest, now)),
          count: fmt(count(ours)),
        },
      ]
    : product
      ? [{ id: 'product', label, help: t('app.tpl.lastSent.none'), count: fmt(0) }]
      : [];
  const rows = [
    ...fromProduct,
    ...mine
      .filter((s) => s.from !== 'product')
      .map((s) => ({
        id: s.id,
        label:
          s.kind === 'flow'
            ? t('app.tpl.lastSent.flow', { flow: s.name })
            : t('app.tpl.lastSent.own'),
        help: t('app.tpl.lastSent.last', lastOf(w, s, now)),
        count: fmt(s.to.length),
      })),
  ];
  if (rows.length === 0) return undefined;
  const date = dayTime(w.locale, WORKSPACE_START, now, { timeZone: workspace.timeZone });
  return { period: t('app.tpl.lastSent.period', { date }), rows };
}

/** What a template last sent, her product's sends counted in, as the templates list says it. */
export function lastWith(
  last: { at: string; count: number } | undefined,
  template: string,
  sends: readonly SendRec[],
): { at: string; count: number } | undefined {
  const ours = sends.filter((s) => s.template === template && s.from === 'product');
  if (ours.length === 0) return last;
  const at = ours.reduce((a, s) => (s.at > a ? s.at : a), last?.at ?? '');
  return { at, count: (last?.count ?? 0) + count(ours) };
}

/** Her words with each `{variable}` filled from `values`; one without a value stays as written. */
export const filledWith = (text: string, values: Readonly<Record<string, string>>) =>
  text.replace(/\{([^{}]+)\}/g, (all, name: string) => values[name.trim()] ?? all);

/** What fills an email her product sent: the person's first name, her business, and its data. */
export function valuesFor(person: string, data: Readonly<Record<string, PropValue>> = {}) {
  return {
    ...Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k.replaceAll('_', ' '), String(v)]),
    ),
    product: siteProfile.businessName,
    'first name': person.split(' ')[0] ?? person,
  };
}

/**
 * An email her product sent someone (C-137), as a row of their Recent: its subject as it arrived,
 * "From your product · Password reset", its time as Sent's row says it, from the inbox's `now`, so
 * one email has one time (C-144), and, while it waits, why, with the way to Balance when money is
 * what it waits for.
 */
export function productRow(
  w: Words,
  send: { id: string; at: string; held?: 'balance' | 'spam' },
  template: { name: string; subject: string },
  person: string,
  now: string,
): { at: string; row: RecentRow } {
  return {
    at: send.at,
    row: {
      id: send.id,
      words: filledWith(template.subject, valuesFor(person)),
      when: rowTime(w, send.at, now),
      product: {
        template: template.name,
        held: send.held ? w.t(`app.person.recent.held.${send.held}`) : undefined,
        addMoney: send.held === 'balance' || undefined,
      },
    },
  };
}
