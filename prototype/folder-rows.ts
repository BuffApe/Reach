/**
 * Sent and Drafts as rows (C-111): Sent is what the team sent one to one, each with who sent it and
 * as whom ("Sent by Sam as Maya"); Drafts is what she started and didn't send, with where she
 * started it and when it goes. The same rows as every view, from the same model.
 */
import type { InboxRow } from '../apps/app/src/screens/inbox-types.ts';
import { type InboxMessage, type Mate, mates } from './data/inbox.ts';
import { hueFor } from './data/people.ts';
import { rowTime, whenLabel } from './inbox-format.ts';
import { lastSent, listOf, meOf } from './inbox-model.ts';
import { draftsOf, firstLine, rowOf } from './inbox-rows.ts';
import type { Inbox } from './inbox-store.ts';
import type { Common } from './screen-common.ts';
import { shownBy } from './sent-by.ts';

/** Names as one list in her language: "Omar Haddad and Ravi Menon". */
export const namesOf = (c: Common, names: readonly string[]) =>
  new Intl.ListFormat(c.locale, { type: 'conjunction' }).format(names);

/**
 * Sent: each conversation the team wrote in and each email her product sent, by the last sent; only
 * her team's or her product's when she shows only those (C-144).
 */
export function sentRowsOf(b: Inbox, c: Common): InboxRow[] {
  const me = meOf(b.as);
  const shown = listOf(b.convs, 'sent', me).filter((x) => shownBy(b.sentBy.show, x));
  return shown.map((x) => {
    const m = lastSent(x) as InboxMessage;
    const by = m.from as Mate;
    return {
      ...rowOf(x, b, c),
      snippet: firstLine(m.body),
      time: rowTime(c, m.at, b.now),
      unread: false,
      replying: undefined,
      mention: undefined,
      noReplySince: undefined,
      backAt: undefined,
      // Her product's email (C-137) says so; the team's say who sent it, and as whom.
      ...(m.product
        ? { product: m.product }
        : {
            sentBy: {
              name: mates[by].first,
              as: m.as ? mates[m.as].first : undefined,
              you: by === me,
            },
          }),
    };
  });
}

/** Drafts: her own, the newest first, each with where she started it. */
export function draftRowsOf(b: Inbox, c: Common): InboxRow[] {
  return draftsOf(b).map((d) => {
    const conv = d.conv ? b.convs.find((x) => x.id === d.conv) : undefined;
    return {
      id: d.id,
      name: d.to.length > 0 ? namesOf(c, d.to) : c.t('app.inbox.draft.nobody'),
      hue: hueFor(d.to[0] ?? ''),
      subject: d.subject || conv?.subject || c.t('app.inbox.noSubject'),
      snippet: firstLine(d.body) || c.t('app.inbox.draft.empty'),
      time: rowTime(c, d.at, b.now),
      draft: { started: d.started, sendAt: d.sendAt ? whenLabel(c, d.sendAt, b.now) : undefined },
    };
  });
}
