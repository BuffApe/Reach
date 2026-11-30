/**
 * Her flows as they stand now (C-068): each flow's "stops for" rule applied to who got in. Anyone
 * who paid or replied after getting in leaves a flow that stops for it, and nobody who asked us to
 * stop stays in a marketing flow. The flow screens and the journey test read this.
 */
import { type Did, didSince } from './data/activity.ts';
import { type FlowPerson, type FlowRec, type StopsFor, sampleFlows } from './data/flows.ts';
import type { Person } from './data/people.ts';
import { agreesTo, everyone } from './data/roster.ts';
import { peopleNow } from './people-now.ts';
import type { Page } from './store.ts';

const DID: Record<StopsFor, Did> = { pays: 'paid', replies: 'replied' };

/** Why someone in a flow must leave it now, and when; undefined when they stay. */
export function leaves(
  f: FlowRec,
  x: FlowPerson,
  list: readonly Person[],
): Pick<FlowPerson, 'why' | 'left'> | undefined {
  const p = list.find((y) => y.name === x.name);
  const e = p?.consent.email;
  if (f.topic !== null && e?.state === 'stopped') return { why: 'stopped', left: e.at };
  for (const rule of f.stopsFor) {
    const a = didSince(x.name, DID[rule], x.entered);
    if (a) return { why: a.did, left: a.at };
  }
  return undefined;
}

/**
 * Could they have got in at all: they are in her list and, for a marketing flow, agreed to its
 * topic or asked us to stop since (and so left).
 */
const couldGetIn = (f: FlowRec, x: FlowPerson, list: readonly Person[]): boolean => {
  const p = list.find((y) => y.name === x.name);
  if (!p) return false;
  return f.topic === null || agreesTo(p, f.topic) || p.consent.email.state === 'stopped';
};

/** One flow, with its rule applied to the people in it. */
export function flowNow(f: FlowRec, list: readonly Person[]): FlowRec {
  const people = f.people
    .filter((x) => couldGetIn(f, x, list))
    .map((x): FlowPerson => {
      if (x.state === 'replied' || x.state === 'left') return x;
      const out = leaves(f, x, list);
      return out ? { ...x, ...out, state: 'left', at: undefined } : x;
    });
  return { ...f, people, holds: people.filter((x) => x.state === 'held').length };
}

/** The people in it now: waiting or held, not those who replied or left. */
export const inItNow = (f: FlowRec): number =>
  f.people.filter((x) => x.state === 'waiting' || x.state === 'held').length;

/** One of her sample flows as it stands, over her whole list: what the scenes show. */
export function sampleNow(id: string): FlowRec {
  const f = sampleFlows().find((x) => x.id === id);
  if (!f) throw new Error(`No sample flow ${id}`);
  return flowNow(f, everyone);
}

/** Her flows now, as the screens show them. */
export const flowsNow = (page: Page): FlowRec[] => {
  const list = peopleNow(page.people);
  return page.reaches.flows.list.map((f) => flowNow(f, list));
};

/** The flow open now. */
export const openFlowNow = (page: Page): FlowRec | undefined => {
  const all = flowsNow(page);
  return all.find((x) => x.id === page.reaches.flows.open) ?? all[0];
};
