/**
 * Where everyone who got into a flow is now (C-068, C-138): in it, finished, replied, or stopped
 * early, each person in one place. The counts line and the people page both read this, so every
 * count opens the names behind it. Who finished comes from the sends list when the flow has one;
 * a count with fewer names than people is filled with sample names (`moreNames`), never left bare.
 */
import { formatDate } from '@buffcore/i18n';
import { namesOf, sendOf } from './data/facts.ts';
import type { FlowPerson, FlowRec } from './data/flow-types.ts';
import { eventDone } from './data/flows-people.ts';
import { moreNames } from './data/more-people.ts';
import { inItNow } from './flow-now.ts';
import type { Common } from './screen-common.ts';

/** They replied: the reply rule took them out, or they replied where it doesn't stop it. */
const replied = (x: FlowPerson) =>
  x.state === 'replied' || (x.state === 'left' && x.why === 'replied');

export interface Tally {
  now: number;
  finished: string[];
  /** Who replied by name, from the flow's people, then the rest of its count. */
  replied: FlowPerson[];
  repliedRest: string[];
  /** Who a stop rule (paying, her product's event, unsubscribing) or a Decide took out. */
  stopped: FlowPerson[];
}

export function tallyOf(f: FlowRec): Tally {
  const named = f.people.map((x) => x.name);
  const reached = namesOf(sendOf(f.id));
  const finished = reached.length > 0 ? reached : moreNames(f.finished, named, 0);
  const said = f.people.filter(replied);
  const rest = Math.max(0, f.replied - said.length);
  return {
    now: inItNow(f),
    finished,
    replied: said,
    repliedRest: moreNames(rest, [...named, ...finished], 200),
    stopped: f.people.filter((x) => x.state === 'left' && !replied(x)),
  };
}

/** "In it now 1 · Finished 6 · Replied 1 · Stopped 2": Stopped only once someone has. */
export function countsOf(f: FlowRec, c: Common): string {
  const n = tallyOf(f);
  const values = {
    now: c.fmt(n.now),
    done: c.fmt(n.finished.length),
    replied: c.fmt(n.replied.length + n.repliedRest.length),
    stopped: c.fmt(n.stopped.length),
  };
  return c.t(n.stopped.length > 0 ? 'app.flows.counts.stopped' : 'app.flows.counts', values);
}

/**
 * Why a run stopped, in a word or two (C-138): "Replied", "Paid", "Unsubscribed", or what her
 * product says the event means ("Finished setup"), else "Did note_created".
 */
export function whyOf(x: FlowPerson, c: Common): string {
  const event = x.event ?? '';
  if (x.why === 'replied') return c.t('app.flows.why.replied');
  if (x.why === 'paid' || event === 'order_paid') return c.t('app.flows.why.paid');
  if (x.why === 'stopped') return c.t('app.flows.why.unsubscribed');
  return eventDone[event] ?? c.t('app.flows.why.did', { event });
}

/** When they left, as a list row ends: this year's day, with no year ("Nov 24"). */
export const leftOn = (x: FlowPerson, c: Common): string =>
  formatDate(c.locale, x.left ?? x.entered, { month: 'short', day: 'numeric' });
