/**
 * What a thread shows from the store (C-020, C-021, C-111, C-112): its emails (each read cleanly,
 * with who it went to and who sent it as whom), notes and who picked it up, oldest first, and the
 * person it is with, in her words and her time.
 */
import type { ThreadEntry, ThreadPerson } from '../apps/app/src/screens/inbox-types.ts';
import { type Conversation, type InboxMessage, mates, orgs, watcher } from './data/inbox.ts';
import { byName } from './data/roster.ts';
import { namesOf } from './folder-rows.ts';
import { clockOf, dateOf, entryTime } from './inbox-format.ts';
import { meOf } from './inbox-model.ts';
import { faceOf } from './inbox-rows.ts';
import type { Inbox } from './inbox-store.ts';
import { kindOfName } from './kind-props.ts';
import { mailOf } from './mail-props.ts';
import type { Common } from './screen-common.ts';
import { isAddress } from './write-model.ts';

/** A note's or an event's author: someone on the team, or the watcher. */
const authorOf = (id: string) => (id === watcher.id ? watcher : mates[id as keyof typeof mates]);

/** One email: who wrote it, where it went, as whom, who else got it, and how it reads. */
function messageOf(m: InboxMessage, x: Conversation, b: Inbox, c: Common) {
  return {
    kind: 'message' as const,
    id: m.id,
    at: m.at,
    from: m.from === 'them' ? ('them' as const) : ('team' as const),
    who: m.from === 'them' ? faceOf(x.with) : mates[m.from],
    body: m.body,
    time: entryTime(c, m.at, b.now),
    day: dateOf(c, m.at),
    address: `${x.to}@`,
    sender: m.from === 'them' && x.address && x.address !== x.with ? x.address : undefined,
    sentAs:
      m.from !== 'them' && m.as ? { by: mates[m.from].first, as: mates[m.as].first } : undefined,
    cc: m.cc?.length ? namesOf(c, m.cc) : undefined,
    mail: mailOf(m, x, b, c),
  };
}

/** The emails, notes and who picked it up, oldest first, in her words and her time. */
export function entriesOf(x: Conversation, b: Inbox, c: Common): ThreadEntry[] {
  const me = meOf(b.as);
  const all: (ThreadEntry & { at: string })[] = [
    ...x.messages.map((m) => messageOf(m, x, b, c)),
    ...x.notes.map((n) => ({
      kind: 'note' as const,
      id: n.id,
      at: n.at,
      who: authorOf(n.by),
      first: authorOf(n.by).first,
      body: n.body,
      time: entryTime(c, n.at, b.now),
      clock: clockOf(c, n.at),
      day: dateOf(c, n.at),
    })),
    ...x.events.map((e) => ({
      kind: 'holder' as const,
      id: e.id,
      at: e.at,
      event: e.kind,
      who: mates[e.by],
      by: mates[e.by].first,
      other: e.other ? mates[e.other].first : undefined,
      you: e.by === me,
    })),
  ];
  return all.sort((p, q) => (p.at < q.at ? -1 : 1)).map(({ at: _, ...e }) => e as ThreadEntry);
}

/** The person beside the thread: what they are, how to reach them, and what they said. */
export function personOf(x: Conversation, b: Inbox, c: Common): ThreadPerson {
  const p = byName(x.with);
  const first = x.messages.find((m) => m.from === 'them') ?? x.messages[0];
  const email = p?.consent.email.state ?? 'unknown';
  const theirs = b.convs.filter((y) => y.with === x.with).length;
  // An address she wrote to that no one in People had: a person now, kind New (C-111).
  const fresh = b.added.includes(x.with) ? c.t('app.inbox.kind.new') : undefined;
  return {
    ...faceOf(x.with),
    first: isAddress(x.with) ? x.with : (x.with.split(' ')[0] ?? x.with),
    kind: kindOfName(c, x.with) ?? fresh,
    org: orgs[x.with],
    email: p?.email ?? x.address,
    since: first ? dateOf(c, first.at) : undefined,
    conversations: c.fmt(theirs),
    consent: c.t(`app.thread.person.consent.${email}`),
  };
}
