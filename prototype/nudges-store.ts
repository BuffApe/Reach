/**
 * The nudges (C-037): two playbooks started by her product's events, on the frame (C-033). The trial
 * one takes over from her older trial flow when it turns on, so nobody gets both (as the welcome
 * series does, C-034); the onboarding one turns on once her app says when someone makes a first
 * note. A week on, their numbers are on the flow they run as. Each person goes through once, and
 * leaves when they do the thing. Pure like the rest.
 */
import type { FlowPerson } from './data/flow-types.ts';
import { trialMatching } from './data/flows.ts';
import { WEEK_MS } from './data/playbooks.ts';
import { NUDGE_WEEK } from './data/playbooks-nudges.ts';
import { agreesTo, from } from './data/roster.ts';
import { flowIdOf, reducePlaybooks } from './playbooks-store.ts';
import type { Page } from './store.ts';

export type NudgeId = 'trial-ending' | 'onboarding';

export interface Nudges {
  /** Her app now tells Reach when someone makes a first note. */
  event: boolean;
  /** A week has passed since each went on. */
  week: Partial<Record<NudgeId, boolean>>;
  /** The trial nudge turned her older trial flow off when it went on. */
  tookOver: boolean;
}

export const noNudges: Nudges = { event: false, week: {}, tookOver: false };

export type NudgeAction = { type: 'nudge-on' } | { type: 'nudge-event' } | { type: 'nudge-week' };

export const isNudge = (id: string): id is NudgeId => id === 'trial-ending' || id === 'onboarding';

/** Her older flow that does the same as the trial nudge, while it can still email anyone. */
export const likeFlow = (page: Page) =>
  page.reaches.flows.list.find((f) => f.id === 'trial' && f.status !== 'off');

/** What stops a nudge turning on now: an event her app doesn't send yet. */
export const nudgeNeed = (page: Page, id: NudgeId): 'event' | undefined =>
  id === 'onboarding' && !page.reaches.nudges.event ? 'event' : undefined;

/** The trial nudge takes over: her older trial flow goes off, so nobody new gets into it. */
function takeOver(page: Page): Page {
  if (!likeFlow(page)) return page;
  const list = page.reaches.flows.list.map((f) =>
    f.id === 'trial' ? { ...f, status: 'off' as const } : f,
  );
  const nudges = { ...page.reaches.nudges, tookOver: true };
  return { ...page, reaches: { ...page.reaches, nudges, flows: { ...page.reaches.flows, list } } };
}

/** Who is in it a week on, by name: two still waiting for the next email, from her own people. */
function inIt(id: NudgeId, now: string): FlowPerson[] {
  const yesterday = new Date(Date.parse(now) - 24 * 3600_000).toISOString();
  const names =
    id === 'trial-ending'
      ? trialMatching.map((p) => p.name)
      : from('events')
          .filter((p) => agreesTo(p, 'updates'))
          .map((p) => p.name);
  return names.slice(0, 2).map((name, i) => ({
    id: `${id}-${i + 1}`,
    name,
    state: 'waiting',
    entered: yesterday,
  }));
}

/** A week on: what the nudge did, on the flow it runs as, and the prototype's clock with it. */
function week(page: Page, id: NudgeId): Page {
  const n = page.reaches.nudges;
  const w = NUDGE_WEEK[id];
  if (n.week[id] || page.reaches.playbooks.on[id] !== 'on') return page;
  const now = new Date(Date.parse(page.now) + WEEK_MS).toISOString();
  const list = page.reaches.flows.list.map((f) =>
    f.id === flowIdOf(id)
      ? { ...f, sent: w.sent, replied: w.replied, finished: w.finished, people: inIt(id, now) }
      : f,
  );
  return {
    ...page,
    now,
    reaches: {
      ...page.reaches,
      flows: { ...page.reaches.flows, list },
      // A week on, it is no longer just on: the switch says what it does, not "nothing has gone".
      playbooks: { ...page.reaches.playbooks, justOn: false },
      nudges: { ...n, week: { ...n.week, [id]: true } },
    },
  };
}

export function reduceNudges(page: Page, a: NudgeAction): Page {
  const id = page.reaches.playbooks.open;
  if (!isNudge(id) || page.net === 'offline') return page;
  const n = page.reaches.nudges;
  switch (a.type) {
    case 'nudge-on': {
      // Turned on only when nothing stops it; then it starts the recipe on the screen as a flow.
      if (nudgeNeed(page, id)) return page;
      const on = reducePlaybooks(page, { type: 'playbook-on' });
      return id === 'trial-ending' && on !== page ? takeOver(on) : on;
    }
    case 'nudge-event':
      return { ...page, reaches: { ...page.reaches, nudges: { ...n, event: true } } };
    case 'nudge-week':
      return week(page, id);
  }
}
