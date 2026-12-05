/**
 * Send one email from your product (C-137) in the prototype's app: a template's call from its
 * version in use (opened by the flows that already send it), its preview and call filled from her
 * product's last send of it, Last sent and the templates list from the page's sends (her product's
 * counted in), and the emails her product sent someone, from the inbox's Sent, in their Recent.
 */
import { whenShort } from '../apps/app/src/screens/inbox-words.ts';
import type { TemplateVariable } from '../apps/app/src/screens/TemplateView.tsx';
import { workspace } from './data/maya.ts';
import { requestsOf, type SendRequest } from './data/product-sends.ts';
import type { TemplateRec } from './data/templates.ts';
import { lastSent } from './inbox-model.ts';
import type { Common } from './screen-common.ts';
import { productConvsWith } from './send-one-inbox.ts';
import {
  type CallOf,
  callFor,
  costOf,
  lastSentOf,
  lastWith,
  productRow,
  valuesFor,
} from './send-one-props.ts';
import type { Page } from './store.ts';
import { varsOf } from './template-vars.ts';
import { flowsUsing } from './templates-facts.ts';
import { currentOf, findTemplate, versionsOf } from './templates-store.ts';

/** A template's version in use, as the store keeps it. */
const inUse = (page: Page, id: string) => {
  const s = page.reaches.tpl;
  const n = currentOf(s, id);
  return versionsOf(s, id).find((v) => v.n === n);
};

/**
 * A template's call to copy: on one for receipts, codes and resets, with what each email costs and
 * the flows that already send it, so her product calls only for the rest; on any other, none. `of`
 * is a real send of it, whose person and data the example carries instead of the sample's.
 */
export function sendNow(page: Page, c: Common, x: TemplateRec | undefined, of?: CallOf) {
  if (x?.purpose !== 'transactional') return {};
  const v = inUse(page, x.id);
  const variables = varsOf(`${v?.subject ?? ''} ${v?.body ?? ''}`);
  const flows = flowsUsing(page, x.id).map((f) => f.name);
  return {
    examples: callFor({ id: x.id, name: x.name, variables }, undefined, of),
    cost: costOf(c.locale),
    flows:
      flows.length > 0
        ? {
            names: new Intl.ListFormat(c.locale, { type: 'conjunction' }).format(flows),
            count: flows.length,
          }
        : undefined,
  };
}

/** Her product's newest send of a template (C-137), as Sent holds it: whom, with what, and when. */
export function lastProductSend(page: Page, id: string): SendRequest | undefined {
  return page.sent
    .filter((s) => s.template === id)
    .flatMap(requestsOf)
    .reduce<SendRequest | undefined>((a, r) => (!a || r.at > a.at ? r : a), undefined);
}

/**
 * A template her product sent fills its preview from that send, never the sample person: each
 * value the send carried, and one line saying whose send and when (C-137, `app.tpl.previewFrom.send`).
 * Before her product sends one, the preview is the sample's.
 */
export function previewNow(
  page: Page,
  c: Common,
  id: string,
  variables: readonly TemplateVariable[],
) {
  const last = lastProductSend(page, id);
  if (!last) return { variables };
  const values: Readonly<Record<string, string>> = valuesFor(last.to.name, last.data);
  return {
    variables: variables.map((v) => {
      const value = values[v.name];
      return value === undefined ? v : { ...v, state: 'filled' as const, value };
    }),
    // Said from the inbox's now, as Sent and the thread say it: one email, one time (C-144).
    previewFrom: c.t('app.tpl.previewFrom.send', {
      who: last.to.name,
      time: whenShort(c.locale, last.at, Date.parse(page.inbox.now), workspace.timeZone),
    }),
    last,
  };
}

/** The call Sources shows: her Password reset's, which no flow sends. */
export const sourcesCallNow = (page: Page, c: Common) =>
  sendNow(page, c, findTemplate(page.reaches.tpl, 'reset')).examples;

/** How many it sent from each place, her product's first, over one period. */
export const lastSentNow = (page: Page, c: Common, x: TemplateRec) =>
  lastSentOf(c, x.id, page.sent, Date.parse(page.inbox.now), x.purpose === 'transactional');

/** What it last sent, as the templates list says it, her product's sends counted in. */
export const lastNow = (page: Page, x: TemplateRec) => lastWith(x.last, x.id, page.sent);

/** The emails her product sent someone, as rows of their Recent: the same as Sent holds. */
export function productRowsFor(page: Page, c: Common, name: string) {
  return productConvsWith(page.inbox.convs, name).map((x) => {
    const m = lastSent(x);
    return productRow(
      c,
      { id: x.id, at: m?.at ?? '' },
      { name: m?.product ?? '', subject: x.subject },
      name,
      page.inbox.now,
    );
  });
}
