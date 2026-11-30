/**
 * Keeping her provider for some inboxes (C-117), in the domain slice of the store: the way picked,
 * which of the team's addresses stay at the provider, the provider's steps one at a time, the test
 * mail through the route, then freeing up the addresses that come here. Nothing about her domain's
 * records changes: its mail stays at the provider, which passes on only the addresses she brings
 * here. The order never bounces mail: the route first, freeing up last, and undoing puts them
 * back first. The fake route is in `data/split-delivery.ts`.
 */
import { fixStep, freeStepOf, testStepOf } from '../apps/app/src/screens/split-steps.ts';
import { mailToday } from './data/domain-receive.ts';
import { familyOf, outcomeOf } from './data/split-delivery.ts';

/** Not set up; the steps; the test mail sent; it didn't arrive; it came, so free them up; working. */
export type SplitStatus = 'off' | 'steps' | 'waiting' | 'failed' | 'free' | 'on';

export interface Split {
  /** "Keep … for some inboxes" is the way picked in the choices. */
  chosen: boolean;
  status: SplitStatus;
  /** The step open, from 0: the one she is on, the one to fix, or none while the test is out. */
  open: number | null;
  /** The team's addresses that stay at the provider; left out, each member's own address. */
  kept?: readonly string[];
  /** How many test mails were sent. */
  tests: number;
  /** She looked while the test was out and it wasn't here yet: still inside the hour. */
  looked: boolean;
  /** Why the last test didn't arrive: the provider sent it back, or nothing came all hour. */
  why?: 'returned' | 'silent';
  /** The words of how to undo it at the provider, open. */
  undo: boolean;
}

export const noSplit: Split = {
  chosen: false,
  status: 'off',
  open: 0,
  tests: 0,
  looked: false,
  undo: false,
};

export type SplitAction =
  | { type: 'domain-split-pick' }
  | { type: 'domain-split-kept'; kept: readonly string[] }
  | { type: 'domain-split-start' }
  | { type: 'domain-split-step'; step: number }
  | { type: 'domain-split-send' }
  | { type: 'domain-split-look' }
  | { type: 'domain-split-freed' }
  | { type: 'domain-split-change' }
  | { type: 'domain-split-undo'; open: boolean }
  | { type: 'domain-split-removed' };

/** Under way: its steps, its test, what to fix, or the addresses to free up. */
export const splitting = (s: Split) =>
  s.status === 'steps' || s.status === 'waiting' || s.status === 'failed' || s.status === 'free';

/** Named for the first time: a domain with mail at a provider has this way picked first. */
export const firstSplit = (s: Split, domain: string): Split =>
  s.status === 'off' ? { ...s, chosen: mailToday(domain) !== undefined } : s;

const familyIn = (domain: string) => familyOf(mailToday(domain)?.provider ?? '');

/**
 * What the fake route did with the test mail out: it came, so the last step opens to free them up;
 * nothing yet on a first look inside the hour; else it didn't arrive, and the step to fix opens.
 */
function arrived(s: Split, domain: string): Split {
  const family = familyIn(domain);
  const found = outcomeOf(family, s.tests);
  if (found === 'arrived')
    return { ...s, status: 'free', why: undefined, looked: false, open: freeStepOf(family) };
  if (found === 'silent' && !s.looked) return { ...s, looked: true };
  return { ...s, status: 'failed', why: found, looked: false, open: fixStep(family, found) };
}

/** Back to not set up, with keeping still picked: the steps start again from the first. */
const reset = (s: Split): Split => ({
  ...s,
  status: 'off',
  open: 0,
  tests: 0,
  why: undefined,
  looked: false,
  undo: false,
});

/** `ready`: sending is ready, so Reach takes mail for the domain and the test mail can go. */
export function reduceSplit(s: Split, a: SplitAction, domain: string, ready = true): Split {
  switch (a.type) {
    case 'domain-split-pick':
      return { ...s, chosen: true };
    case 'domain-split-kept':
      return s.status === 'off' ? { ...s, kept: a.kept } : s;
    case 'domain-split-start':
      return { ...reset(s), chosen: true, status: 'steps' };
    case 'domain-split-step': {
      // Freeing up waits for the test mail: until it came through, that last step doesn't open.
      const family = familyIn(domain);
      const last = s.status === 'free' ? freeStepOf(family) : testStepOf(family);
      return splitting(s) ? { ...s, open: Math.max(0, Math.min(last, a.step)) } : s;
    }
    case 'domain-split-send':
      if (!ready || (s.status !== 'steps' && s.status !== 'failed')) return s;
      return { ...s, status: 'waiting', open: null, tests: s.tests + 1, looked: false };
    case 'domain-split-look':
      return s.status === 'waiting' ? arrived(s, domain) : s;
    case 'domain-split-freed':
      return s.status === 'free' ? { ...s, status: 'on', open: null } : s;
    case 'domain-split-change':
      // Before the test came through, no address has moved: back to the choices. After it, the
      // words to put them back at the provider first.
      if (s.status === 'free') return { ...s, undo: true };
      return splitting(s) ? reset(s) : s;
    case 'domain-split-undo':
      return s.status === 'free' || s.status === 'on' ? { ...s, undo: a.open } : s;
    case 'domain-split-removed':
      // She put the addresses back and removed the route at the provider: all mail stays there.
      return s.undo ? reset(s) : s;
  }
}
