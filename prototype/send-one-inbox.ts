/**
 * Send one email from your product (C-137) in the inbox: each email her product sent with one call
 * is a conversation of one email, in Sent only, "From your product · Password reset", filled in as
 * it went: the version in use, the person's first name, her business, the call's data. A person's
 * Recent lists the same conversations, so a row there opens the email where sent mail is read.
 */
import { type AddressId, addresses, type Conversation, INBOX_DOMAIN } from './data/inbox.ts';
import { requestsOf } from './data/product-sends.ts';
import { byName } from './data/roster.ts';
import type { SendRec } from './data/sends.ts';
import { fromProduct } from './inbox-model.ts';
import { filledWith, valuesFor } from './send-one-props.ts';
import { currentOf, findTemplate, type Tpl, versionsOf } from './templates-store.ts';

/** The address it went from, as the inbox names its addresses; the shared hello@ if none is hers. */
const addressOf = (line: string): AddressId => {
  const [local, domain] = line.split('@');
  return (
    (domain === INBOX_DOMAIN ? addresses.find((a) => a.local === local)?.id : undefined) ?? 'hello'
  );
};

/** Her product's emails in a send, one conversation each, as they arrived. */
export function productConvs(s: SendRec, tpl: Tpl): Conversation[] {
  const x = findTemplate(tpl, s.template);
  const v = versionsOf(tpl, s.template).find((y) => y.n === currentOf(tpl, s.template));
  if (!x || !v) return [];
  return requestsOf(s).map((r) => {
    const values = valuesFor(r.to.name, r.data);
    const id = `${s.id}:${byName(r.to.name)?.id ?? r.to.email}`;
    return {
      id,
      with: r.to.name,
      to: addressOf(tpl.lines[x.id] ?? x.line),
      subject: filledWith(v.subject, values),
      messages: [
        {
          id: `${id}:mail`,
          from: 'maya',
          product: x.name,
          body: filledWith(v.body, values),
          at: r.at,
        },
      ],
      notes: [],
      events: [],
      holder: null,
      unread: false,
      state: 'done',
    };
  });
}

/** The emails her product sent someone, newest first: what their Recent lists beside conversations. */
export const productConvsWith = (convs: readonly Conversation[], name: string) =>
  convs.filter((c) => c.with === name && fromProduct(c));
