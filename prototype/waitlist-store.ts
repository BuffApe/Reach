/**
 * The waitlist slice of the prototype's store (C-035): whether her page takes names, the reward she
 * promised, the line a week on, letting the first people in, and a visitor on the page. The recipe
 * (the confirmation email, how the line moves, when it stops) is the playbook frame's own steps, so
 * she changes them as any playbook's. Only a confirmed sign-up counts; the page asks for an email
 * and nothing else. Nothing here is sent live. Pure like the rest.
 */
import { WEEK_MS } from './data/playbooks.ts';
import { WAITLIST_WELCOME } from './data/start-flows.ts';
import { costCents } from './data/update.ts';
import { lineBack, lineTop, visitor, WAITLIST_WEEK } from './data/waitlist.ts';
import { stepsOf } from './playbooks-store.ts';
import type { Page } from './store.ts';

export type WaitlistState = 'ready' | 'on' | 'off';

/** What a visitor's page shows: the form (or a friend's link), check your email, their place. */
export type VisitorStep = 'open' | 'friend' | 'sent' | 'confirmed' | 'already' | 'left';

export interface Waitlist {
  /** Never on, taking names, or closed: closed, everyone on it keeps their place. */
  state: WaitlistState;
  justOn: boolean;
  /** A week has passed since it went on: the sample line. */
  week: boolean;
  /** The reward in her words, and what the people who joined were promised. */
  reward: string;
  promised: string;
  /** The reward's sheet: open, its words, and the warning once people were promised another. */
  editing: boolean;
  draft: string;
  warned: boolean;
  /** The sheet that lets the first people in, and the number she typed. */
  letting: boolean;
  letText: string;
  /** How many she let in, and when. */
  letIn: number;
  letAt: string;
  copied: '' | 'link' | 'embed';
  /** The visitor on her page, the email they typed, and confirmations since the week's sample. */
  visit: VisitorStep;
  /** Their first name, which they may leave empty (C-136). */
  first: string;
  email: string;
  more: number;
  /** A week on, someone confirmed comes back by their link to see their place. */
  returning: boolean;
  /** They pressed Join with an empty or bad address: the page says so under the field. */
  bad: boolean;
  /** "Check your email": the link went again, once. */
  resent: boolean;
  /** She opened her page as her people see it, from the playbook page (PLAY-12). */
  previewing: boolean;
  /** The welcome's sheet is open (C-136): the email, who gets it, Turn it on. */
  welcoming: boolean;
}

export const noWaitlist: Waitlist = {
  state: 'ready',
  justOn: false,
  week: false,
  reward: 'Early access, and your first three months free',
  promised: '',
  editing: false,
  draft: '',
  warned: false,
  letting: false,
  letText: '',
  letIn: 0,
  letAt: '',
  copied: '',
  visit: 'open',
  first: '',
  email: '',
  more: 0,
  returning: false,
  bad: false,
  resent: false,
  previewing: false,
  welcoming: false,
};

export type WaitlistAction =
  | { type: 'waitlist-on' }
  | { type: 'waitlist-off' }
  | { type: 'waitlist-week' }
  | { type: 'waitlist-copy'; what: 'link' | 'embed' }
  | { type: 'waitlist-reward-edit' }
  | { type: 'waitlist-reward-text'; text: string }
  | { type: 'waitlist-reward-save' }
  | { type: 'waitlist-reward-close' }
  | { type: 'waitlist-let' }
  | { type: 'waitlist-let-text'; text: string }
  | { type: 'waitlist-let-send' }
  | { type: 'waitlist-let-close' }
  | { type: 'waitlist-visit'; ref?: boolean }
  | { type: 'waitlist-return' }
  | { type: 'waitlist-first'; text: string }
  | { type: 'waitlist-email'; text: string }
  | { type: 'waitlist-join' }
  | { type: 'waitlist-confirm' }
  | { type: 'waitlist-resend' }
  | { type: 'waitlist-leave' }
  | { type: 'waitlist-preview' }
  | { type: 'waitlist-preview-close' };

/** Who has confirmed: the week's line, and anyone since. Only they count, and only they move. */
export const confirmedOf = (w: Waitlist): number => (w.week ? WAITLIST_WEEK.confirmed : 0) + w.more;

/** Its recipe's choice for a decide step, as she has it now. */
const chosen = (page: Page, step: string) =>
  stepsOf(page.reaches.playbooks, 'waitlist').find((s) => s.id === step)?.chosen;

/** She chose to stop at 250 confirmed, and the line is there: the page takes no more names. */
export const isFull = (page: Page): boolean =>
  chosen(page, 'cap') === '250' && confirmedOf(page.reaches.waitlist) >= 250;

/** How the line moves now: by friends who confirm, or in the order people confirmed. */
export const movesOf = (page: Page): 'friends' | 'order' =>
  chosen(page, 'moves') === 'order' ? 'order' : 'friends';

/** The most she can let in now: those confirmed and not let in yet. */
export const waitingOf = (w: Waitlist): number => Math.max(0, confirmedOf(w) - w.letIn);

/** The number she typed, when it is a whole number she can let in. */
export function letCount(w: Waitlist): number | undefined {
  const n = Number(w.letText.trim());
  return Number.isInteger(n) && n > 0 && n <= waitingOf(w) ? n : undefined;
}

/** An email already on the list: someone in the line, or the visitor once they joined. */
const onList = (w: Waitlist, email: string) =>
  [...lineTop, ...lineBack].some((r) => r.email === email) ||
  (email === visitor.email && (w.visit === 'confirmed' || w.more > 0));

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The visitor's page: they join, confirm by the email, and can leave. */
function reduceVisit(w: Waitlist, a: WaitlistAction): Waitlist {
  switch (a.type) {
    case 'waitlist-visit':
      return {
        ...w,
        visit: a.ref ? 'friend' : 'open',
        first: '',
        email: '',
        returning: false,
        bad: false,
        resent: false,
      };
    case 'waitlist-return':
      return { ...w, visit: 'confirmed', email: '', returning: true };
    case 'waitlist-first':
      return { ...w, first: a.text };
    case 'waitlist-email':
      return { ...w, email: a.text, bad: false };
    case 'waitlist-join': {
      const email = w.email.trim().toLowerCase();
      // An empty or bad address isn't sent anything: the page says so under the field.
      if (!EMAIL.test(email)) return { ...w, bad: true };
      return { ...w, visit: onList(w, email) ? 'already' : 'sent', bad: false, resent: false };
    }
    case 'waitlist-resend':
      // Once: the same link again, never a stream of them.
      return w.visit === 'sent' ? { ...w, resent: true } : w;
    case 'waitlist-confirm':
      return w.visit === 'sent' ? { ...w, visit: 'confirmed', more: w.more + 1 } : w;
    case 'waitlist-leave':
      // Leaving gives their place to the next person; someone from the week's line leaves it too.
      return w.visit === 'confirmed'
        ? { ...w, visit: 'left', more: w.more - 1, returning: false }
        : w;
    default:
      return w;
  }
}

/** The reward: changing it after people joined warns once that they were promised another. */
function reduceReward(w: Waitlist, a: WaitlistAction): Waitlist {
  switch (a.type) {
    case 'waitlist-reward-edit':
      return { ...w, editing: true, draft: w.reward, warned: false };
    case 'waitlist-reward-text':
      return { ...w, draft: a.text, warned: false };
    case 'waitlist-reward-save': {
      const draft = w.draft.trim();
      if (draft === '') return w;
      if (w.promised && draft !== w.promised && !w.warned) return { ...w, warned: true };
      return { ...w, reward: draft, editing: false, warned: false };
    }
    default:
      return { ...w, editing: false, warned: false };
  }
}

/** Letting the first people in: only whole numbers she can, and only what her balance covers. */
function reduceLet(page: Page, a: WaitlistAction): Waitlist {
  const w = page.reaches.waitlist;
  switch (a.type) {
    case 'waitlist-let':
      return { ...w, letting: true };
    case 'waitlist-let-text':
      return { ...w, letText: a.text };
    case 'waitlist-let-send': {
      const n = letCount(w);
      if (!n || costCents(n) > page.balance || page.send.paused) return w;
      return { ...w, letting: false, letIn: w.letIn + n, letAt: page.now, letText: '' };
    }
    default:
      return { ...w, letting: false };
  }
}

/** Someone just confirmed: her welcome flow, when it is on, sends them its one email (C-136). */
function welcomed(page: Page, before: Waitlist): Page {
  if (before.visit !== 'sent') return page;
  const f = page.reaches.flows;
  const list = f.list.map((x) =>
    x.id === WAITLIST_WELCOME && x.status !== 'off'
      ? { ...x, sent: x.sent + 1, finished: x.finished + 1 }
      : x,
  );
  return { ...page, reaches: { ...page.reaches, flows: { ...f, list } } };
}

/** Only the Owner changes the reward and lets people in; anyone else is refused here too. */
const OWNER_ONLY = /^waitlist-(reward|let)/;

/** Turning it on or off reaches the playbook list (Running, how many are on). */
function withOn(page: Page, w: Waitlist, on: 'on' | 'off'): Page {
  const pb = page.reaches.playbooks;
  return {
    ...page,
    reaches: {
      ...page.reaches,
      waitlist: w,
      playbooks: { ...pb, on: { ...pb.on, waitlist: on }, justOn: false },
    },
  };
}

export function reduceWaitlist(page: Page, a: WaitlistAction): Page {
  const w = page.reaches.waitlist;
  if (OWNER_ONLY.test(a.type) && page.sendAs.viewer !== 'owner') return page;
  if (page.net === 'offline' && !/^waitlist-(visit|return|preview)/.test(a.type)) return page;
  const set = (next: Waitlist, screen = page.screen): Page => ({
    ...page,
    screen,
    reaches: { ...page.reaches, waitlist: next },
  });
  switch (a.type) {
    case 'waitlist-on':
      return withOn(page, { ...w, state: 'on', justOn: w.state === 'ready' }, 'on');
    case 'waitlist-off':
      return w.state === 'on' ? withOn(page, { ...w, state: 'off', justOn: false }, 'off') : page;
    case 'waitlist-week': {
      if (w.state !== 'on' || w.week) return page;
      const now = new Date(Date.parse(page.now) + WEEK_MS).toISOString();
      return { ...set({ ...w, week: true, justOn: false, promised: w.reward }), now };
    }
    case 'waitlist-copy':
      return set({ ...w, copied: a.what });
    case 'waitlist-preview':
      return set({ ...w, previewing: true });
    case 'waitlist-preview-close':
      return set({ ...w, previewing: false });
    case 'waitlist-visit':
    case 'waitlist-return':
      return set(reduceVisit(w, a), 'waitlist-page');
    case 'waitlist-confirm':
      // Confirmed, they are on the list: her welcome, when it is on, greets them (C-136).
      return welcomed(set(reduceVisit(w, a)), w);
    case 'waitlist-first':
    case 'waitlist-email':
    case 'waitlist-join':
    case 'waitlist-resend':
    case 'waitlist-leave':
      return set(reduceVisit(w, a));
    case 'waitlist-let':
    case 'waitlist-let-text':
    case 'waitlist-let-send':
    case 'waitlist-let-close':
      return set(reduceLet(page, a));
    default:
      return set(reduceReward(w, a));
  }
}
