/**
 * The updates sent once (C-036): a launch announcement and a beta feedback ask start an update
 * (C-013) with its people and words filled, and it goes the way every update does, through the card,
 * the checks and Undo (C-014, C-015). The investor update goes one email each, from her own address,
 * to the people she marked Investor, after she reads it whole and sees who and what it costs. Nothing
 * here is sent live. Pure like the rest.
 */
import { INVESTOR_SEND_ID, type OnceId, onceById } from './data/onetime.ts';
import { costCents } from './data/update.ts';
import { kindNow } from './kinds-store.ts';
import { peopleNow } from './people-now.ts';
import type { Page } from './store.ts';
import { went } from './went.ts';

export interface Once {
  /** The update she last started from one of these, while it is hers to review or undo. */
  started: OnceId | '';
  /** The investor update: its sheet open, its words as she has them, and whether it went. */
  reviewing: boolean;
  body: string;
  sent: boolean;
  /**
   * How Beta feedback asks (PLAY-06): everyone now, as this update, or each one who joins, two
   * weeks in, as a playbook she turns on.
   */
  beta: BetaWhen;
}

export type BetaWhen = 'now' | 'joins';

export const noOnce: Once = { started: '', reviewing: false, body: '', sent: false, beta: 'now' };

export type OnceAction =
  | { type: 'once-when'; when: BetaWhen }
  | { type: 'once-start'; id: 'launch' | 'beta-feedback' }
  | { type: 'once-review' }
  | { type: 'once-body'; text: string }
  | { type: 'once-close' }
  | { type: 'once-send' };

/** Her investors now: the people she marked Investor, never anyone who asked her to stop. */
export const investorsOf = (page: Page) =>
  peopleNow(page.people).filter(
    (p) => kindNow(page.kinds, p.id) === 'investor' && p.consent.email.state !== 'stopped',
  );

/** An update is waiting on her or on its time: starting another would replace it, so it can't. */
export const updateWaiting = (page: Page): boolean =>
  page.send.drafted && !['draft', 'undone', 'sent'].includes(page.send.delivery);

/** The investor update's words: what she changed in the sheet, else the draft. */
export const investorBody = (o: Once): string => o.body || (onceById('investor')?.body ?? '');

/** Why the investor update can't go now, or nothing. */
export function investorBlock(page: Page): 'nobody' | 'short' | 'paused' | 'sent' | undefined {
  const n = investorsOf(page).length;
  if (page.reaches.once.sent) return 'sent';
  if (n === 0) return 'nobody';
  if (page.send.paused) return 'paused';
  return costCents(n) > page.balance ? 'short' : undefined;
}

/** A launch or a beta ask: the update with its words filled in, in the composer, for her to check. */
function start(page: Page, id: 'launch' | 'beta-feedback'): Page {
  const d = onceById(id);
  if (!d || updateWaiting(page)) return page;
  const send = {
    ...page.send,
    intent: d.intent,
    note: '',
    topic: 'updates',
    line: d.line,
    drafted: true,
    subject: d.subject,
    body: d.body,
    when: 'later' as const,
    delivery: 'draft' as const,
    fixing: false,
  };
  return {
    ...page,
    send,
    screen: 'update',
    reaches: { ...page.reaches, once: { ...page.reaches.once, started: id } },
  };
}

/** The investor update goes: one email each, from her own address, now. */
function sendInvestor(page: Page): Page {
  const o = page.reaches.once;
  if (investorBlock(page)) return page;
  const next = went(page, {
    id: INVESTOR_SEND_ID,
    kind: 'template',
    template: INVESTOR_SEND_ID,
    name: onceById('investor')?.subject ?? '',
    topic: null,
    to: investorsOf(page).map((p) => p.id),
    skipped: [],
    at: page.now,
    went: false,
  });
  return { ...next, reaches: { ...next.reaches, once: { ...o, reviewing: false, sent: true } } };
}

export function reduceOnce(page: Page, a: OnceAction): Page {
  const o = page.reaches.once;
  const set = (once: Once): Page => ({ ...page, reaches: { ...page.reaches, once } });
  // Which way Beta feedback asks is hers to look at, offline too: it starts nothing.
  if (a.type === 'once-when') return set({ ...o, beta: a.when });
  // Offline nothing starts or goes; the investor update is the Owner's own, from her address.
  if (page.net === 'offline') return page;
  const hers = page.sendAs.viewer === 'owner';
  switch (a.type) {
    case 'once-start':
      return start(page, a.id);
    case 'once-review':
      // Anyone may read it whole; only she changes its words, and only before it goes.
      return set({ ...o, reviewing: true, body: investorBody(o) });
    case 'once-body':
      return hers && !o.sent ? set({ ...o, body: a.text }) : page;
    case 'once-close':
      return set({ ...o, reviewing: false });
    case 'once-send':
      return hers ? sendInvestor(page) : page;
  }
}
