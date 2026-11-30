/**
 * The welcome series in the prototype's store (C-034). "Turn on" is the playbook frame's (C-033);
 * this adds what a series does around it: it can't turn on while her product sends no sign-ups
 * (C-009), turning it on takes over from her flow "Welcome new people" (so nobody gets two), and a
 * week on its emails have gone, through the gate, to who signed up since. Pure like the rest.
 */
import type { FlowPerson } from './data/flow-types.ts';
import { WEEK_MS } from './data/playbooks.ts';
import { OLD_WELCOME, WELCOME_SENT, WELCOME_WEEK } from './data/welcome.ts';
import { flowIdOf } from './playbooks-flow.ts';
import type { PlaybookAction } from './playbooks-store.ts';
import type { Page } from './store.ts';

export interface Welcome {
  /** A week has passed since it went on. */
  week: boolean;
  /** Turning it on turned her flow "Welcome new people" off. */
  tookOver: boolean;
}

export const noWelcome: Welcome = { week: false, tookOver: false };

export type WelcomeAction = { type: 'welcome-week' };

const DAY_MS = 24 * 60 * 60 * 1000;

/** It starts from her product's sign-ups: without them it can't turn on. */
export const welcomeBlocked = (page: Page): boolean => !page.people.eventSource;

/** Who is partway a week on, in the flow it runs as: named, with when their next email goes. */
const partway = (): FlowPerson[] =>
  WELCOME_WEEK.next.map((n) => ({
    id: n.id,
    name: n.name,
    state: 'waiting',
    // The second email goes two days after they got in, the third a week after.
    entered: new Date(Date.parse(n.at) - (n.email === 'mail-2' ? 2 : 7) * DAY_MS).toISOString(),
    at: n.at,
  }));

/** Turning the series on turns "Welcome new people" off, once, and says so. */
function takeOver(before: Page, after: Page): Page {
  const on = (p: Page) => p.reaches.playbooks.on.welcome === 'on';
  const old = after.reaches.flows.list.find((f) => f.id === OLD_WELCOME);
  if (!on(after) || on(before) || old?.status !== 'running') return after;
  const list = after.reaches.flows.list.map((f) =>
    f.id === OLD_WELCOME ? { ...f, status: 'off' as const } : f,
  );
  return {
    ...after,
    reaches: {
      ...after.reaches,
      welcome: { ...after.reaches.welcome, tookOver: true },
      flows: { ...after.reaches.flows, list },
    },
  };
}

/** A playbook action, with the series' own rules around it. */
export function withWelcome(page: Page, a: PlaybookAction, run: (p: Page) => Page): Page {
  const opening = page.reaches.playbooks.open === 'welcome';
  if (a.type === 'playbook-on' && opening && welcomeBlocked(page)) return page;
  return takeOver(page, run(page));
}

/** A week on: its emails went to who signed up, and the clock moves with it. */
export function reduceWelcome(page: Page, _a: WelcomeAction): Page {
  const r = page.reaches;
  if (r.welcome.week || r.playbooks.on.welcome !== 'on') return page;
  const w = WELCOME_WEEK;
  const list = r.flows.list.map((f) =>
    f.id === flowIdOf('welcome')
      ? { ...f, sent: WELCOME_SENT, replied: w.replied, finished: w.finished, people: partway() }
      : f,
  );
  return {
    ...page,
    now: new Date(Date.parse(page.now) + WEEK_MS).toISOString(),
    reaches: {
      ...r,
      welcome: { ...r.welcome, week: true },
      playbooks: { ...r.playbooks, justOn: false },
      flows: { ...r.flows, list },
    },
  };
}
