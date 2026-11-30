/**
 * The update slice of the prototype's store (C-013 to C-016): what she typed, the AI's draft she
 * edits, when it goes, where it stands (scheduled, undone, sending, retrying, held, sent) and
 * whether sending is paused for bounces. Pure like the rest: a journey is these actions at once.
 */
import { reduceFunds } from './balance-store.ts';
import { NOW } from './data/ledger.ts';
import { updateOf } from './data/sends.ts';
import { draft, type ListKind, line } from './data/update.ts';
import { peopleNow } from './people-now.ts';
import type { Screen } from './screen-names.ts';
import { type Gate, gateNow } from './send-gate.ts';
import type { Page } from './store.ts';
import { went } from './went.ts';

/** Where the update stands after she approves it. */
export type Delivery = 'draft' | 'scheduled' | 'undone' | 'sending' | 'retrying' | 'held' | 'sent';

export interface Send {
  intent: string;
  /** The AI has drafted it: there is an update to open. */
  drafted: boolean;
  subject: string;
  body: string;
  when: 'later' | 'now';
  delivery: Delivery;
  /** Sending is paused: nothing new goes out until it is resumed. */
  paused: boolean;
  /** Who paused it: the bounce rule, which she resumes on Results, or Reach's team (C-130), who only can. */
  pausedBy: 'rule' | 'reach';
  /** The results show bounces and complaints rising. */
  risky: boolean;
  /** She is fixing the postal address from the card: it comes back to the card. */
  fixing: boolean;
  /** The release note she pasted, the AI drafts from it. */
  note: string;
  /** The topic the update is about: it decides who gets it. */
  topic: string;
  /** The line it goes out from. */
  line: string;
  /** The count she opened into names, and the screen it opened from (back goes there). */
  list: ListKind;
  listFrom: Screen;
  /** When it goes, once she approves it. */
  at: string;
}

export const noSend: Send = {
  note: '',
  topic: 'updates',
  line: line.address,
  list: 'recipients',
  listFrom: 'update',
  intent: '',
  drafted: false,
  subject: '',
  body: '',
  when: 'later',
  delivery: 'draft',
  paused: false,
  pausedBy: 'rule',
  risky: false,
  fixing: false,
  at: NOW,
};

export type SendAction =
  | { type: 'send-intent'; text: string }
  | { type: 'send-note'; text: string }
  | { type: 'send-topic'; topic: string }
  | { type: 'send-line'; line: string }
  | { type: 'send-list'; kind: ListKind }
  | { type: 'send-edit' }
  | { type: 'send-start' }
  | { type: 'send-subject'; text: string }
  | { type: 'send-body'; text: string }
  | { type: 'send-when'; when: 'later' | 'now' }
  | { type: 'send-review' }
  | { type: 'send-open' }
  | { type: 'send-approve' }
  | { type: 'send-undo' }
  | { type: 'send-outage' }
  | { type: 'send-recover' }
  | { type: 'send-hold' }
  | { type: 'send-release' }
  | { type: 'send-done' }
  | { type: 'send-fix-postal' }
  | { type: 'send-results' }
  | { type: 'send-bounces' }
  | { type: 'send-reach-pause' }
  | { type: 'send-resume' }
  | { type: 'send-new' };

/** After a send goes out, the next send's cost is drawn from the balance. */
export interface Moved {
  send: Send;
  balance: number;
}

export function reduceSend(s: Send, a: SendAction, gate: Gate, balance: number): Moved {
  const set = (next: Partial<Send>, cents = balance): Moved => ({
    send: { ...s, ...next },
    balance: cents,
  });
  switch (a.type) {
    case 'send-intent':
      return set({ intent: a.text });
    case 'send-note':
      return set({ note: a.text });
    case 'send-topic':
      return set({ topic: a.topic });
    case 'send-line':
      return set({ line: a.line });
    case 'send-list':
      return set({ list: a.kind });
    case 'send-edit':
      // Change the words or the time without undoing: it waits for her yes again, nothing goes between.
      return s.delivery === 'scheduled' || s.delivery === 'retrying'
        ? set({ delivery: 'draft' })
        : set({});
    case 'send-start':
      // The AI drafts from what she typed, the release note and her product's voice (sample text).
      // Drafting is metered on the balance once per draft (the page draws it); a pause stops
      // sending, not drafting.
      return s.intent.trim() === ''
        ? set({})
        : set({ drafted: true, subject: draft.subject, body: draft.body, delivery: 'draft' });
    case 'send-subject':
      return set({ subject: a.text });
    case 'send-body':
      return set({ body: a.text });
    case 'send-when':
      return set({ when: a.when });
    case 'send-review':
    case 'send-open':
      return set({ fixing: false });
    case 'send-approve': {
      // Nothing that is blocked goes: not the postal address, not too many, not the balance.
      if (!gate.ok || s.body.trim() === '' || (s.delivery !== 'draft' && s.delivery !== 'undone'))
        return set({});
      return set({ delivery: s.when === 'now' ? 'sending' : 'scheduled' });
    }
    case 'send-undo':
      return s.delivery === 'scheduled' || s.delivery === 'retrying'
        ? set({ delivery: 'undone' })
        : set({});
    case 'send-outage':
      // The provider is down: it waits and tries again, and a retry can never send twice.
      return s.delivery === 'scheduled' || s.delivery === 'sending'
        ? set({ delivery: 'retrying' })
        : set({});
    case 'send-recover':
      return s.delivery === 'retrying' ? set({ delivery: 'sent' }) : set({});
    case 'send-hold':
      // Its time came and other emails had used the balance: it is held whole, never part-sent.
      return s.delivery === 'scheduled' && gate.short ? set({ delivery: 'held' }) : set({});
    case 'send-release':
      // After a top-up the card says it is ready, and it waits for her "Send it now".
      return s.delivery === 'held' && !gate.short ? set({ delivery: 'sent' }) : set({});
    case 'send-done':
      return s.delivery === 'sending' || s.delivery === 'scheduled'
        ? set({ delivery: 'sent' })
        : set({});
    case 'send-fix-postal':
      return set({ fixing: true });
    case 'send-results':
      return set({});
    case 'send-bounces':
      // Bounces and complaints rose: new sending stops, and it says why. Reach's pause stays Reach's.
      return set({ risky: true, paused: true, pausedBy: s.paused ? s.pausedBy : 'rule' });
    case 'send-reach-pause':
      // Reach's team paused it from the console (C-130).
      return set({ paused: true, pausedBy: 'reach' });
    case 'send-resume':
      // Only Reach's team lifts Reach's pause; her Resume lifts only the rule's.
      return s.pausedBy === 'reach' ? set({}) : set({ paused: false, risky: false });
    case 'send-new':
      return set({
        note: '',
        intent: '',
        drafted: false,
        subject: '',
        body: '',
        delivery: 'draft',
      });
  }
}

/** Tomorrow at 10 AM her time (15:00 UTC), from a moment: when a scheduled update goes. */
export function tomorrowAt(now: string): string {
  const d = new Date(now);
  d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCHours(15, 0, 0, 0);
  return d.toISOString().replace('.000Z', 'Z');
}

/**
 * What the update draws, as lines in her history: the AI's draft once, and its emails when it goes,
 * to the people in her list who agreed to its topic (`sends.ts`), at the time it goes.
 */
function drawn(page: Page, before: Send, after: Send, a: SendAction): Page {
  let next = page;
  if (!before.drafted && after.drafted) {
    const r = reduceFunds(next.funds, { type: 'funds-draft', at: next.now }, next.balance, false);
    next = { ...next, funds: r.funds, balance: r.cents };
  }
  if (before.delivery !== 'sent' && after.delivery === 'sent') {
    // After a hold, it goes when she taps "Send it now"; otherwise at its time.
    const at = a.type === 'send-release' ? next.now : after.at;
    const all = updateOf(peopleNow(next.people), at, after.topic, after.subject);
    const gate = gateNow(next);
    next = went(next, { ...all, to: all.to.slice(0, gate.reach) });
  }
  return next;
}

/** When an approved update goes: now, or tomorrow at ten. */
const goesAt = (page: Page, s: Send, after: Send): string =>
  after.delivery === 'sending' || (after.delivery === 'scheduled' && s.delivery !== 'scheduled')
    ? after.when === 'now'
      ? page.now
      : tomorrowAt(page.now)
    : s.at;

/** The page after a send action: the update, the balance it draws from, and where it lands. */
export function reduceSendPage(page: Page, a: SendAction): Page {
  const gate = gateNow(page);
  const moved = reduceSend(page.send, a, gate, page.balance);
  const at = goesAt(page, page.send, moved.send);
  // A count opens into its people and goes back to the screen it came from.
  const from = a.type === 'send-list' ? page.screen : moved.send.listFrom;
  const send = { ...moved.send, listFrom: from, at };
  // Held: its time has come, so the page is at that moment.
  const now = send.delivery === 'held' && page.send.delivery !== 'held' ? at : page.now;
  const next = drawn({ ...page, now }, page.send, send, a);
  return {
    ...next,
    send,
    screen: sendScreen(a, page.send) ?? page.screen,
    fault: false,
  };
}

/** The screen an action lands on. */
export function sendScreen(a: SendAction, s: Send): Screen | undefined {
  switch (a.type) {
    case 'send-start':
      return s.intent.trim() === '' ? undefined : 'update';
    case 'send-list':
      return 'update-people';
    case 'send-edit':
      return s.delivery === 'scheduled' || s.delivery === 'retrying' ? 'update' : undefined;
    case 'send-review':
      return 'update-card';
    case 'send-open':
      return s.delivery === 'sent' ? 'results' : 'update-card';
    case 'send-fix-postal':
      return 'postal';
    case 'send-results':
    case 'send-bounces':
      return 'results';
    case 'send-new':
      return 'reaches';
    default:
      return undefined;
  }
}
