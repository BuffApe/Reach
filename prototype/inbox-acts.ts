/**
 * What one action does to one conversation (C-021, C-114, C-116), and who may do it (Q9): the first
 * to pick a conversation up holds it; the owner may take back any conversation, a teammate only
 * what nobody holds; a watcher reads and adds notes, never replies or holds. Mail to someone's own
 * address is theirs from the start: nobody else holds it, takes it or is handed it (J10). Sending
 * is `reply-send.ts`.
 */
import { type Conversation, type Mate, mateReplies } from './data/inbox.ts';
import { meOf, otherOf } from './inbox-model.ts';
import { type Inbox, snap } from './inbox-store.ts';
import { ownerOf } from './write-model.ts';

export type ConvAct =
  | { kind: 'hold' }
  | { kind: 'take' }
  | { kind: 'hand' }
  | { kind: 'done' }
  | { kind: 'snooze'; until: string }
  | { kind: 'cancel-reminder' }
  /** What a teammate does meanwhile, on his own phone: a seed's or a journey's step. */
  | { kind: 'mate-holds'; mate: Mate }
  | { kind: 'mate-replying'; mate: Mate }
  | { kind: 'mate-sends' };

/** One minute, in milliseconds: how long ago a teammate's move happened, in a seed. */
const MINUTE = 60_000;
const ago = (now: string, ms: number) => new Date(Date.parse(now) - ms).toISOString();

const owner: Mate = 'maya';

/** One conversation changed; the rest as they were. */
const change = (b: Inbox, id: string, f: (c: Conversation) => Conversation): Inbox => ({
  ...b,
  convs: b.convs.map((c) => (c.id === id ? f(c) : c)),
});

const event = (
  c: Conversation,
  kind: 'held' | 'handed' | 'took',
  by: Mate,
  at: string,
  other?: Mate,
) => [...c.events, { id: `${c.id}-e${c.events.length + 1}`, kind, by, other, at }];

export function act(b: Inbox, id: string, a: ConvAct): Inbox {
  const c = b.convs.find((x) => x.id === id);
  if (!c) return b;
  const me = meOf(b.as);
  switch (a.kind) {
    case 'mate-holds':
      return change(b, id, (x) => ({
        ...x,
        holder: a.mate,
        events: event(x, 'held', a.mate, ago(b.now, MINUTE / 2)),
      }));
    case 'mate-replying':
      return change(b, id, (x) => ({ ...x, replying: a.mate }));
    case 'mate-sends': {
      const r = mateReplies[id];
      if (!r) return b;
      const message = {
        id: `${id}-m${c.messages.length + 1}`,
        from: r.from,
        body: r.body,
        at: ago(b.now, MINUTE),
      };
      // Answering picks it up: the first to do so holds it, so the bar says it is his (Q9).
      return change(b, id, (x) => ({
        ...x,
        replying: undefined,
        messages: [...x.messages, message],
        holder: x.holder ?? r.from,
        events: x.holder ? x.events : event(x, 'held', r.from, message.at),
      }));
    }
    case 'cancel-reminder':
      return {
        ...change(b, id, (x) => ({ ...x, remindAt: undefined })),
        toast: { kind: 'reminder' },
        undo: snap(b),
      };
  }
  // The rest are the team's: a watcher has no such buttons, and nothing changes.
  if (me === null) return b;
  // Someone else's own address: it stays theirs. The bar already says whose it is, so no toast
  // says it again, and none speaks of handing over what is never handed (INBOX-13).
  const own = ownerOf(c.to);
  if (own && own !== me && (a.kind === 'hold' || a.kind === 'take')) {
    return { ...b, denied: true };
  }
  // Her own address stays hers: it is not handed to anyone.
  if (own && a.kind === 'hand') return b;
  switch (a.kind) {
    case 'hold':
      // Someone else got there first: it stays theirs, and she is told who.
      if (c.holder && c.holder !== me) return { ...b, raced: true };
      if (c.holder === me) return b;
      return {
        ...change(b, id, (x) => ({ ...x, holder: me, events: event(x, 'held', me, b.now) })),
        toast: { kind: 'held' },
        undo: snap(b),
      };
    case 'take':
      if (c.holder === me) return b;
      if (c.holder && me !== owner)
        return { ...b, denied: true, toast: { kind: 'denied', holder: c.holder } };
      return {
        ...change(b, id, (x) => ({
          ...x,
          holder: me,
          events: event(x, x.holder ? 'took' : 'held', me, b.now, x.holder ?? undefined),
        })),
        raced: false,
        toast: { kind: 'took' },
        undo: snap(b),
      };
    case 'hand': {
      const to = otherOf(me);
      if (c.holder === to) return b;
      if (c.holder && c.holder !== me && me !== owner) {
        return { ...b, denied: true, toast: { kind: 'denied', holder: c.holder } };
      }
      return change(b, id, (x) => ({
        ...x,
        holder: to,
        events: event(x, 'handed', me, b.now, to),
      }));
    }
    case 'done':
      return change(b, id, (x) => ({ ...x, state: 'done', unread: false }));
    case 'snooze':
      return change(b, id, (x) => ({ ...x, state: 'snoozed', snoozedUntil: a.until }));
  }
}
