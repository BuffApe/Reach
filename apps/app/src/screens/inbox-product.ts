/**
 * The emails her product sent with one call (C-137) where sent mail is read: each a row in Sent, "From
 * your product · Password reset", and a conversation of one email that nobody holds, read-only, with no
 * Reply box until someone replies. A person's Recent lists the same, and opens them here.
 */
import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { listProductSends } from 'flows-extension/contract';
import { getSite } from 'reach-extension/contract';
import { type Member, useMembers } from './inbox-data.ts';
import { localOf } from './inbox-entries.ts';
import { limitOf, NO_COPIES, noop } from './inbox-thread-parts.ts';
import type { InboxRow } from './inbox-types.ts';
import { entryTime, firstLine, rowTime } from './inbox-words.ts';
import type { RecentRow } from './PersonRecent.tsx';
import type { ThreadViewProps } from './thread-view-types.ts';

export type ProductSend = RouteOutput<typeof listProductSends>['items'][number];

/** A product send's place in the inbox's paths: its ID, marked so it is never read as a conversation. */
const PREFIX = 'product-';
export const productPath = (id: string) => `${PREFIX}${id}`;
/** The send a path's ID names, or none for a conversation. */
export const productAt = (id: string): string | undefined =>
  id.startsWith(PREFIX) ? id.slice(PREFIX.length) : undefined;

interface Words {
  t: T;
  locale: string;
  now: number;
}

const nameOf = (t: T, s: ProductSend) => s.to ?? t('app.people.unnamed');

/** One in Sent: who it went to, its subject and first words, when, and the template it used. */
export const productRow = (s: ProductSend, w: Words): InboxRow => ({
  id: productPath(s.id),
  name: nameOf(w.t, s),
  subject: s.subject || w.t('app.inbox.noSubject'),
  snippet: firstLine(s.body),
  time: rowTime(w.locale, s.at, w.now),
  product: s.template.name,
});

/**
 * One in a person's Recent: its subject, when, "From your product · Password reset", and while it
 * waits why, with the way to Balance when money is what it waits for.
 */
export function productRecent(s: ProductSend, w: Words): RecentRow {
  const held =
    s.status !== 'held'
      ? undefined
      : s.balance
        ? w.t('app.person.recent.held.balance')
        : s.why || w.t('app.person.recent.held.spam');
  return {
    id: productPath(s.id),
    words: s.subject || firstLine(s.body),
    when: rowTime(w.locale, s.at, w.now),
    product: {
      template: s.template.name,
      ...(held ? { held } : {}),
      ...(s.balance ? { addMoney: true } : {}),
    },
  };
}

/**
 * The email opened: one message from the team, said as her product's, that nobody holds. Her business
 * sent it, drawn as the workspace's mark, never a face that could read as someone on the team (C-144).
 */
export function productThread(
  s: ProductSend,
  w: Words & { me: Member; business: string; onBack: () => void },
): ThreadViewProps {
  const name = nameOf(w.t, s);
  const address = localOf(s.from || null);
  const business = { name: w.business, mark: true };
  return {
    subject: s.subject || w.t('app.inbox.noSubject'),
    person: { name, first: s.to ? (name.split(' ')[0] ?? name) : name },
    address,
    entries: [
      {
        kind: 'message',
        id: s.id,
        from: 'team',
        who: business,
        body: s.body,
        time: entryTime(w.locale, s.at, w.now),
        address,
        product: s.template.name,
      },
    ],
    holding: { kind: 'nobody' },
    role: w.me.role,
    fromProduct: true,
    composer: {
      mode: 'reply',
      body: '',
      from: address,
      fromWho: business,
      to: { name },
      cost: '',
      canReply: false,
      copies: NO_COPIES,
      files: [],
      onUnattach: noop,
      onMode: noop,
      onBody: noop,
      onSend: noop,
      onSendAnyway: noop,
      onAskCancel: noop,
      onUndo: noop,
      onMention: noop,
    },
    sheet: null,
    snoozeOptions: [],
    remindChoices: [],
    remindDates: [],
    attachChoices: [],
    laterChoices: [],
    limit: limitOf(w.locale),
    mail: { onImages: noop, onTrust: noop, onWhole: noop, onQuoted: noop, onFile: noop },
    load: 'ready',
    onBack: w.onBack,
    onEarlier: noop,
    onHold: noop,
    onTake: noop,
    onHand: noop,
    onDone: noop,
    onSheet: noop,
    onSnooze: noop,
    onUpdate: noop,
    onCancelReminder: noop,
    onRemind: noop,
    onNotSpam: noop,
    onForwardedFrom: noop,
    onReplyAll: noop,
    onForward: noop,
    onFileClose: noop,
    onAttachFile: noop,
    onLaterAt: noop,
  };
}

/** The product email a path opens, as a thread's view; none for a conversation or one not found yet. */
export function useProductThread(id: string, onBack: () => void): ThreadViewProps | undefined {
  const t = useT();
  const { locale } = useLocale();
  const { me } = useMembers();
  const { api } = useShell();
  const sendId = productAt(id);
  const read = useProductSends(Boolean(sendId));
  const site = useRoute(api, getSite, {}, { enabled: Boolean(sendId) }).data;
  if (!sendId) return undefined;
  const s = read.data?.items.find((one) => one.id === sendId);
  if (!s) return undefined;
  const business = site?.profile?.businessName || t('app.workspaces.unnamed.own');
  return productThread(s, { t, locale, now: Date.now(), me, business, onBack });
}

/** Her product's sends, one person's or everyone's, newest first; nothing is asked until `on`. */
export function useProductSends(on: boolean, person?: string | null) {
  const { api } = useShell();
  return useRoute(
    api,
    listProductSends,
    { query: { limit: 50, ...(person ? { person } : {}) } },
    { enabled: on },
  );
}
