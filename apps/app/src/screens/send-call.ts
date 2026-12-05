/**
 * Send one email from your product (C-137), as the screens say it from what Reach has: a transactional
 * template's own call to copy (its name, the preview's person, its variables as data), opened by the
 * flows that already send it; and Last sent, her product's sends and each flow's, over one period.
 * Plain functions, so the screens and their tests agree.
 */
import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import type { getTemplate } from 'flows-extension/template-contract';
import { dayTime } from './formats.ts';
import { whenShort } from './inbox-words.ts';
import { emailRate } from './rate.ts';
import { dataOf, sendExamples } from './send-example.ts';
import type { LastSentCard, LastSentRow, TemplateSend } from './TemplateSend.tsx';
import { listWords } from './templates-words.ts';

type Sent = RouteOutput<typeof getTemplate>['sent'];

interface Words {
  t: T;
  locale: string;
}

/** Where her product posts one email. */
export const SEND_PATH = '/v1/ext/flows/send';

/** "Password reset" reads `password-reset-1`: the example's own key for retries. */
const keyFor = (name: string) =>
  `${
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'email'
  }-1`;

/** What a template's call is made from: its name, its variables with their example values, who the preview shows. */
export interface CallFrom {
  name: string;
  variables: readonly { name: string; value: string }[];
  to: { email: string; name: string };
}

/** The call in curl and as `fetch`, with her whole key only right after she made it. */
export const callOf = (address: string, from: CallFrom, newKey?: string) =>
  sendExamples(
    address,
    {
      template: from.name,
      to: from.to,
      data: dataOf(from.variables),
      idempotencyKey: keyFor(from.name),
    },
    newKey,
  );

/**
 * A template's call (C-137): on one for receipts, codes and resets, with what each email costs and the
 * flows that already send it, so her product calls only for the rest; on any other, none.
 */
export function templateSendOf(
  w: Words,
  p: {
    transactional: boolean;
    address: string;
    from: CallFrom;
    flows: readonly string[];
    newKey?: string;
  },
): TemplateSend {
  if (!p.transactional) return {};
  return {
    examples: callOf(p.address, p.from, p.newKey),
    ...(p.newKey ? { whole: true, shown: 'fetch' as const } : {}),
    cost: emailRate(w.locale),
    ...(p.flows.length > 0
      ? { flows: { names: listWords(w.locale, p.flows), count: p.flows.length } }
      : {}),
  };
}

/** A value the example stands in for, as `YOUR_KEY` is: `order total` reads `ORDER_TOTAL`. */
const standIn = (name: string) =>
  name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_');

/**
 * Who and what the call's example names (C-144). The preview's person and values, unless a flow sends
 * the template and her product hasn't yet: then they are the flow's own email (a receipt for an order
 * it receipted), so the example names stand-ins, plainly not an order the flow covers.
 */
function exampleOf(p: {
  variables: CallFrom['variables'];
  known: ReadonlyMap<string, { value: string }>;
  flows: readonly string[];
  called: boolean;
}): Pick<CallFrom, 'to' | 'variables'> {
  if (p.flows.length > 0 && !p.called) {
    return {
      to: { email: 'PERSON_EMAIL', name: 'PERSON_NAME' },
      variables: p.variables.map((v) => ({ name: v.name, value: standIn(v.name) })),
    };
  }
  return {
    to: { email: p.known.get('email')?.value ?? '', name: p.known.get('full name')?.value ?? '' },
    variables: p.variables,
  };
}

/**
 * A saved template's part of Send from your product (C-137): its call, to the preview's person with its
 * variables as data (stand-ins for a flow's own email, C-144) and her whole key right after she made
 * it; Last sent; and the ways to copy the call and make a new key.
 */
export function templateCallOf(
  w: Words,
  call: { address: string; newKey?: string; onCopy: (text: string) => void; onNewKey: () => void },
  p: {
    name: string;
    variables: CallFrom['variables'];
    known: ReadonlyMap<string, { value: string }>;
    transactional: boolean;
    flows: readonly string[];
    /** The preview is from her product's own send of it, not a flow's event (C-144). */
    called?: boolean;
    sent: Sent | undefined;
    since: string | undefined;
  },
) {
  const example = exampleOf({ ...p, called: p.called ?? false });
  return {
    send: templateSendOf(w, {
      transactional: p.transactional,
      address: call.address,
      from: { name: p.name, ...example },
      flows: p.flows,
      ...(call.newKey ? { newKey: call.newKey } : {}),
    }),
    lastSent: lastSentOf(w, {
      sent: p.sent,
      since: p.since,
      transactional: p.transactional,
      now: Date.now(),
    }),
    onCopy: call.onCopy,
    onNewKey: call.onNewKey,
  };
}

/**
 * Last sent: one period for every count on it, since the template was made, said once at its head;
 * then what her product sent (on a template it can send, "None yet" until it has), then each flow's,
 * each with who got the last one; every count through `Intl`.
 */
export function lastSentOf(
  w: Words,
  p: { sent: Sent | undefined; since: string | undefined; transactional: boolean; now: number },
): LastSentCard | undefined {
  const { t, locale } = w;
  if (!p.sent || !p.since) return undefined;
  const fmt = (n: number) => new Intl.NumberFormat(locale).format(n);
  const last = (one: { at: string; to: string | null }) =>
    t('app.tpl.lastSent.last', {
      who: one.to ?? t('app.people.unnamed'),
      when: whenShort(locale, one.at, p.now),
    });
  const product: LastSentRow[] = p.sent.product
    ? [
        {
          id: 'product',
          label: t('app.tpl.lastSent.product'),
          help: last(p.sent.product),
          count: fmt(p.sent.product.count),
        },
      ]
    : p.transactional
      ? [
          {
            id: 'product',
            label: t('app.tpl.lastSent.product'),
            help: t('app.tpl.lastSent.none'),
            count: fmt(0),
          },
        ]
      : [];
  const rows = [
    ...product,
    ...p.sent.flows.map((f) => ({
      id: f.id,
      label: t('app.tpl.lastSent.flow', { flow: f.name }),
      help: last(f),
      count: fmt(f.count),
    })),
  ];
  if (rows.length === 0) return undefined;
  return { period: t('app.tpl.lastSent.period', { date: dayTime(locale, p.since, p.now) }), rows };
}
