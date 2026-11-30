/**
 * What the founders' playbooks add to Reaches (C-035 to C-037): the waitlist and its page, the
 * updates sent once, and the nudges. Three small slices beside the playbook frame's, so Reaches'
 * reducer only hands their actions on.
 */
import { type NudgeAction, type Nudges, noNudges, reduceNudges } from './nudges-store.ts';
import { noOnce, type Once, type OnceAction, reduceOnce } from './onetime-store.ts';
import type { Page } from './store.ts';
import {
  noWaitlist,
  reduceWaitlist,
  type Waitlist,
  type WaitlistAction,
} from './waitlist-store.ts';

export type { Nudges } from './nudges-store.ts';
export type { Once } from './onetime-store.ts';
export type { Waitlist } from './waitlist-store.ts';

export const noFounders: { waitlist: Waitlist; once: Once; nudges: Nudges } = {
  waitlist: noWaitlist,
  once: noOnce,
  nudges: noNudges,
};

export type FoundersAction = WaitlistAction | OnceAction | NudgeAction;

export const isFounders = (a: { type: string }): a is FoundersAction =>
  /^(waitlist|once|nudge)-/.test(a.type);

export function reduceFounders(page: Page, a: FoundersAction): Page {
  if (a.type.startsWith('waitlist-')) return reduceWaitlist(page, a as WaitlistAction);
  if (a.type.startsWith('once-')) return reduceOnce(page, a as OnceAction);
  return reduceNudges(page, a as NudgeAction);
}
