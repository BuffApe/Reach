/**
 * What the inbox's screens read from its conversations (C-020, C-114, C-116): who "me" is, which
 * conversations each view holds and how many, who was mentioned, the last word in a thread and
 * plain-word search. One place, so the views column, the list, the thread and the counts agree.
 */
import {
  type AddressId,
  addresses,
  type Conversation,
  type InboxMessage,
  type Mate,
  mates,
} from './data/inbox.ts';

/** The views, in the order of Q18: the three views, one per address, then the folders. */
export const VIEWS = ['for-me', 'shared', 'everything'] as const;
export const FOLDERS = ['sent', 'drafts', 'snoozed', 'done', 'spam'] as const;
export type ViewKey = (typeof VIEWS)[number] | AddressId | (typeof FOLDERS)[number];
export const ALL_VIEWS: readonly ViewKey[] = [...VIEWS, ...addresses.map((a) => a.id), ...FOLDERS];

/** Who is looking: Maya (the owner), Sam (a teammate), or a watcher, who reads and adds notes. */
export type Viewer = Mate | 'watcher';

/** The person on the team looking, or none for a watcher. */
export const meOf = (as: Viewer): Mate | null => (as === 'watcher' ? null : as);

/** The other one on the team: who "Hand to" hands to. */
export const otherOf = (me: Mate): Mate => (me === 'maya' ? 'sam' : 'maya');

/** A note's words name a teammate ("@Sam"). */
export const mentions = (body: string, mate: Mate): boolean =>
  new RegExp(`@${mates[mate].first}\\b`, 'iu').test(body);

/** The team mentioned `mate` in a note on this conversation. */
export const mentioned = (c: Conversation, mate: Mate): boolean =>
  c.notes.some((n) => n.by !== mate && mentions(n.body, mate));

const SHARED: readonly AddressId[] = ['hello', 'support'];

/**
 * For me: mail to my own address, and what I hold, was handed or was mentioned in; and what nobody
 * holds that the AI thinks is mine, until someone answers it (C-022).
 */
export const forMe = (c: Conversation, me: Mate | null): boolean =>
  me !== null &&
  (c.to === me ||
    c.holder === me ||
    mentioned(c, me) ||
    (c.holder === null && c.suggestedFor === me));

/** Her product sent it with one call (C-137): an email of its own, in Sent and nowhere else. */
export const fromProduct = (c: Conversation): boolean =>
  c.messages.length > 0 && c.messages.every((m) => m.product !== undefined);

/** The team wrote in it: one to one, from someone on the team (C-111's Sent). */
export const sentIn = (c: Conversation): boolean => c.messages.some((m) => m.from !== 'them');

/**
 * Is a conversation in a view? Open ones in the views; Snoozed, Done and Spam hold their own; Sent
 * holds every one the team wrote in, whatever its state. Drafts are the slice's own, not here.
 */
export function inView(c: Conversation, view: ViewKey, me: Mate | null): boolean {
  if (fromProduct(c)) return view === 'sent';
  if (view === 'spam') return c.state === 'spam';
  if (c.state === 'spam' || view === 'drafts') return false;
  if (view === 'sent') return sentIn(c);
  if (view === 'snoozed') return c.state === 'snoozed';
  if (view === 'done') return c.state === 'done';
  if (c.state !== 'open') return false;
  switch (view) {
    case 'for-me':
      return forMe(c, me);
    case 'shared':
      return SHARED.includes(c.to);
    case 'everything':
      return true;
    default:
      return c.to === view;
  }
}

/** The newest last: messages, notes and who picked it up, by time. */
const newest = (a: { at: string }, b: { at: string }) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0);

/** The team's last email in a conversation, which Sent shows. */
export const lastSent = (c: Conversation): InboxMessage | undefined =>
  [...c.messages].sort(newest).findLast((m) => m.from !== 'them');

/** A view's conversations, the latest activity first; Sent by what the team sent last. */
export function listOf(convs: readonly Conversation[], view: ViewKey, me: Mate | null) {
  const at = view === 'sent' ? (c: Conversation) => lastSent(c) ?? { at: '' } : lastAt;
  return convs.filter((c) => inView(c, view, me)).sort((a, b) => newest(at(b), at(a)));
}

/** How many each view holds, the same number the views column, the list and the phone show. */
export const countOf = (convs: readonly Conversation[], view: ViewKey, me: Mate | null): number =>
  convs.filter((c) => inView(c, view, me)).length;

/** The last email, which a row shows and a reply answers. */
export const lastMessage = (c: Conversation): InboxMessage | undefined =>
  [...c.messages].sort(newest).at(-1);

/** When something last happened on it: an email or a note. */
export function lastAt(c: Conversation): { at: string } {
  const all = [...c.messages, ...c.notes].sort(newest);
  return all.at(-1) ?? { at: '' };
}

/** A note that mentions me and is why it's mine to see: the row says so instead of the snippet. */
export function mentionFor(c: Conversation, me: Mate | null) {
  if (me === null || c.to === me || c.holder === me) return undefined;
  return [...c.notes].sort(newest).findLast((n) => n.by !== me && mentions(n.body, me));
}

/** The reminder came back: her last email went unanswered past its time (C-116). */
export function reminderDue(c: Conversation, now: string): boolean {
  const last = lastMessage(c);
  return Boolean(c.remindAt && c.remindAt <= now && last && last.from !== 'them');
}

/** A teammate's reply a moment ago, which a second reply asks about first (C-114). */
export function recentMateReply(c: Conversation, me: Mate, now: string) {
  const last = lastMessage(c);
  if (!last || last.from === 'them' || last.from === me) return undefined;
  const ago = Date.parse(now) - Date.parse(last.at);
  return ago >= 0 && ago <= 10 * 60_000 ? { by: last.from, ago } : undefined;
}

/** Words a search ignores: what people say around the thing they look for. */
const QUIET = new Set(
  'the a an i me my we our you your to at in on of for and or with from that this who what met mail email about'.split(
    ' ',
  ),
);

/** The words to look for in what she typed, in plain words. */
export const searchWords = (query: string): string[] =>
  query
    .toLocaleLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 1 && !QUIET.has(w));

/**
 * Plain-word search over every conversation: who it is with, what they are to the business, the
 * subject, the emails and the notes. The best match first, each with the email that matched best.
 */
export function search(
  convs: readonly Conversation[],
  query: string,
  aboutOf: (name: string) => string,
): { conversation: Conversation; message?: InboxMessage }[] {
  const words = searchWords(query);
  if (words.length === 0) return [];
  // Whole words only, so "day" never finds "Friday"; half of them must be there.
  const score = (text: string) => {
    const there = new Set(searchWords(text));
    return words.filter((w) => there.has(w)).length;
  };
  const enough = Math.ceil(words.length / 2);
  return convs
    .map((c) => {
      const best = [...c.messages].sort((a, b) => score(b.body) - score(a.body))[0];
      const around = score(`${c.with} ${aboutOf(c.with)} ${c.subject}`);
      const total = around + (best ? score(best.body) : 0);
      return { conversation: c, message: best && score(best.body) > 0 ? best : undefined, total };
    })
    .filter((x) => x.total >= enough)
    .sort((a, b) => b.total - a.total)
    .map(({ conversation, message }) => ({ conversation, message }));
}
