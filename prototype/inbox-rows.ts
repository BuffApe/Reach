/**
 * The inbox's places and rows, from the store's conversations (C-020): each view with its count,
 * the team at the column's foot, and each conversation as a row. The counts come from the one
 * model (`inbox-model.ts`), so the column, the phone's list and a list's head say the same number.
 */
import type { SectionViews } from '../apps/app/src/screens/AppShell.tsx';
import type { InboxMate, InboxPlace, InboxRow } from '../apps/app/src/screens/inbox-types.ts';
import { rowSortOf } from './ai-props.ts';
import { addresses, type Conversation, mates, orgs } from './data/inbox.ts';
import { hueFor } from './data/people.ts';
import { dayName, rowTime, whenLabel } from './inbox-format.ts';
import {
  ALL_VIEWS,
  countOf,
  FOLDERS,
  lastMessage,
  mentionFor,
  meOf,
  reminderDue,
  type ViewKey,
} from './inbox-model.ts';
import type { Inbox } from './inbox-store.ts';
import { kindOfName } from './kind-props.ts';
import type { Common, Dispatch } from './screen-common.ts';

/** One line of an email, for a row: its first words, the sign-off left out. */
export const firstLine = (body: string) => body.split(/\n\s*\n/)[0]?.replace(/\s+/g, ' ') ?? '';

/** A person's face: their hue, the same on every screen. */
export const faceOf = (name: string) => ({ name, hue: hueFor(name) });

/** What a person is to the business and where, in words the search reads too. */
export const aboutOf = (c: Common) => (name: string) =>
  [kindOfName(c, name), orgs[name]].filter(Boolean).join(' ');

/** Her own drafts, the newest first: a draft is only its author's (C-111). */
export const draftsOf = (b: Inbox) =>
  b.drafts.filter((d) => d.by === b.as).sort((x, y) => (x.at < y.at ? 1 : -1));

/** How many a place holds: Drafts counts her drafts; Sent, a record, shows no number. */
function countIn(b: Inbox, key: ViewKey): number {
  if (key === 'drafts') return draftsOf(b).length;
  if (key === 'sent') return 0;
  return countOf(b.convs, key, meOf(b.as));
}

/** Every place, with how many it holds, formatted with `Intl`; none when it holds none. */
export function placesOf(b: Inbox, c: Common): InboxPlace[] {
  return ALL_VIEWS.map((key) => {
    const n = countIn(b, key);
    const address = addresses.find((a) => a.id === key);
    return {
      key,
      group: address
        ? 'addresses'
        : (FOLDERS as readonly string[]).includes(key)
          ? 'folders'
          : 'views',
      address: address ? `${address.local}@` : undefined,
      owner: address?.owner ? mates[address.owner] : undefined,
      count: n > 0 ? c.fmt(n) : undefined,
    };
  });
}

/** The team at the column's foot: who is looking, and who is replying to whom. */
export function teamOf(b: Inbox): InboxMate[] {
  const me = meOf(b.as);
  return Object.values(mates).map((m) => {
    const busy = b.convs.find((x) => x.state === 'open' && x.replying === m.id);
    return {
      key: m.id,
      name: m.name,
      hue: m.hue,
      team: true,
      first: m.first,
      you: m.id === me,
      replyingTo: busy ? busy.with.split(' ')[0] : undefined,
    };
  });
}

/** A conversation as a row: the last email, who holds it, who is replying, and why it is here. */
export function rowOf(x: Conversation, b: Inbox, c: Common): InboxRow {
  const me = meOf(b.as);
  const last = lastMessage(x);
  const mention = mentionFor(x, me);
  // A row says when its line happened: the mention's note, else the last email.
  const at = mention?.at ?? last?.at ?? '';
  return {
    id: x.id,
    name: x.with,
    hue: hueFor(x.with),
    kind: kindOfName(c, x.with),
    subject: x.subject || c.t('app.inbox.noSubject'),
    snippet: firstLine(last?.body ?? ''),
    time: rowTime(c, at, b.now),
    holder: x.holder ? mates[x.holder] : undefined,
    replying: x.replying && x.replying !== me ? mates[x.replying].first : undefined,
    unread: x.unread,
    mention: mention
      ? {
          by: mates[mention.by as keyof typeof mates]?.first ?? mention.by,
          words: firstLine(mention.body),
        }
      : undefined,
    noReplySince: reminderDue(x, b.now) && last ? dayName(c, last.at, b.now) : undefined,
    backAt:
      x.state === 'snoozed' && x.snoozedUntil ? whenLabel(c, x.snoozedUntil, b.now) : undefined,
    sort: rowSortOf(b, x),
  };
}

/** The views in the column on a computer: the places, the one open, search, the pen and the team. */
export function railOf(b: Inbox, c: Common, dispatch: Dispatch): SectionViews {
  return {
    places: placesOf(b, c),
    current: b.searching ? '' : b.view,
    onPlace: (key) => dispatch({ type: 'inbox-view', view: key as ViewKey }),
    onSearch: () => dispatch({ type: 'inbox-search' }),
    onNew: () => dispatch({ type: 'inbox-new', on: 'computer' }),
    team: teamOf(b),
  };
}
