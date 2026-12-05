/**
 * A template her product sent with one call (C-137) fills its preview from that send (C-144), never
 * from the sample person or another event: each value the call carried, the person it went to and her
 * business, and one line saying whose send it was and when, said as Sent and the thread say it.
 */
import { useShell } from '@buffcore/app-shell';
import type { T } from '@buffcore/i18n';
import { useRoute } from '@buffcore/sdk/react';
import { listProductSends } from 'flows-extension/contract';
import { type Known, knownFrom, personFields } from 'flows-extension/template-page';
import type { ProductSend } from './inbox-product.ts';
import { whenShort } from './inbox-words.ts';
import type { ProductEvent } from './product-data.ts';
import { previewFromOf } from './template-notes.ts';

/** Her product's newest send of this template, or none (before the first, or for a new template). */
export function useLastProductSend(id: string | undefined): ProductSend | undefined {
  const { api } = useShell();
  const read = useRoute(
    api,
    listProductSends,
    { query: { template: id ?? '', limit: 1 } },
    { enabled: Boolean(id) },
  );
  return read.data?.items[0];
}

/** What the preview knows from that send: what the call carried, then whom it went to, then her business. */
export const sendKnown = (send: ProductSend, business: string): Known =>
  knownFrom({
    data: send.data,
    // `to` is their name, else their address: a name fills the person's fields, an address only email.
    person: personFields(
      send.to?.includes('@') ? { name: null, email: send.to } : { name: send.to, email: null },
    ),
    product: business,
  });

/** "Filled in from your product's send to Tomas Rivera, Nov 18, 4:19 AM.": one email, one time. */
export const sendPreviewFrom = (t: T, locale: string, send: ProductSend, now: number) =>
  t('app.tpl.previewFrom.send', { who: send.to ?? '', time: whenShort(locale, send.at, now) });

/** Whose the preview is: her product's last send of it, else the event it reads, else nobody's. */
export const previewLine = (
  t: T,
  locale: string,
  send: ProductSend | undefined,
  example: ProductEvent | undefined,
): { previewFrom?: string } =>
  send
    ? { previewFrom: sendPreviewFrom(t, locale, send, Date.now()) }
    : example
      ? { previewFrom: previewFromOf(t, locale, example) }
      : {};
