/**
 * Waitlist and payments start flows (C-136), the flows slice's own actions: picking what starts a
 * flow (her list, her waitlist, Stripe, her product), Welcome them when they join from the waitlist
 * playbook (its sheet, whose Turn it on makes the flow on in one step, already set to start when
 * someone joins, with its template; once made, the flow opens), and
 * Maya's thank-you on Stripe's payments with Tomas's payment read. Pure like the rest.
 */
import type { FlowRec } from './data/flow-types.ts';
import {
  paidThanks,
  START_FALLBACKS,
  sourceOfStart,
  startById,
  WAITLIST_WELCOME,
  welcomeFlow,
  welcomeTemplate,
} from './data/start-flows.ts';
import { type Flows, onSteps } from './flows-store.ts';
import { stripeOn } from './start-props.ts';
import type { Page } from './store.ts';
import type { Tpl } from './templates-store.ts';

export type StartAction =
  /** Her pick in a flow's first step's sheet, on the open flow or a new one. */
  | { type: 'flows-start'; step: string; start: string }
  /** From the waitlist playbook: its welcome flow, made once, opened. */
  | { type: 'flows-waitlist-welcome' }
  /** The welcome's sheet on the waitlist playbook: open, closed, or Turn it on (made on, closed). */
  | { type: 'flows-welcome-sheet' }
  | { type: 'flows-welcome-close' }
  | { type: 'flows-welcome-on' }
  /** Maya's thank-you, started when Stripe says they paid, and its new words (the journey's start). */
  | { type: 'flows-paid-sample' };

const START: ReadonlySet<string> = new Set([
  'flows-start',
  'flows-waitlist-welcome',
  'flows-welcome-sheet',
  'flows-welcome-close',
  'flows-welcome-on',
  'flows-paid-sample',
]);
export const isStartAction = (a: { type: string }): a is StartAction => START.has(a.type);

/** Where the flow's people come from once its first step has a start of hers. */
function withStart(f: FlowRec, page: Page): FlowRec {
  const id = f.steps.find((x) => x.kind === 'when')?.start;
  const s = id ? startById(id) : undefined;
  if (!id || !s) return f;
  return { ...f, source: sourceOfStart(id, stripeOn(page)), entry: s.entry };
}

/** A new flow, once made, comes from the start she picked for it (C-136). */
export const carryStart = (page: Page, flows: Flows): Flows => ({
  ...flows,
  list: flows.list.map((f) => (f.id === flows.open ? withStart(f, page) : f)),
});

/** The template it sends, with "there" for a first name they didn't give. */
function withWelcomeTemplate(t: Tpl): Tpl {
  const has = t.drafts.some((x) => x.id === WAITLIST_WELCOME);
  return {
    ...t,
    drafts: has
      ? t.drafts
      : [...t.drafts, { ...welcomeTemplate, versions: [...welcomeTemplate.versions] }],
    fallbacks: { ...t.fallbacks, [WAITLIST_WELCOME]: START_FALLBACKS[WAITLIST_WELCOME] ?? {} },
  };
}

/** The thank-you's second version, "Thanks, {first name}, you're on {plan}", in use. */
const withPaidThanks = (t: Tpl): Tpl => ({
  ...t,
  saved: { ...t.saved, thanks: [paidThanks] },
  current: { ...t.current, thanks: paidThanks.n },
  fallbacks: { ...t.fallbacks, thanks: START_FALLBACKS.thanks ?? {} },
});

/**
 * Her thank-you flow, started when Stripe says they paid: a receipt is transactional, so it goes
 * to everyone who pays, with no topic; the last payment came in 3 minutes ago.
 */
const paidFlow = (f: FlowRec, page: Page): FlowRec => ({
  ...f,
  steps: f.steps.map((x) =>
    x.kind === 'when' ? { ...x, start: 'stripe:order_paid', text: 'Stripe says they paid' } : x,
  ),
  source: { kind: 'stripe', event: 'order_paid', agoMinutes: 3, connected: stripeOn(page) },
  topic: null,
});

/** The welcome's sheet, open or closed, on the waitlist's page. */
const welcoming = (page: Page, open: boolean): Page => ({
  ...page,
  reaches: { ...page.reaches, waitlist: { ...page.reaches.waitlist, welcoming: open } },
});

/**
 * Turn it on, from the welcome's sheet: the flow is made on (or turned on, if she made it before),
 * its template with "there" for a missing first name, and the sheet closes on the waitlist's page.
 */
function welcomeOn(page: Page): Page {
  if (page.net === 'offline') return page;
  const r = page.reaches;
  const made = r.flows.list.some((f) => f.id === WAITLIST_WELCOME);
  const list = made
    ? r.flows.list.map((f) =>
        f.id === WAITLIST_WELCOME ? { ...f, status: 'running' as const } : f,
      )
    : [...r.flows.list, welcomeFlow('running')];
  const next = { ...r, flows: { ...r.flows, list }, tpl: withWelcomeTemplate(r.tpl) };
  return welcoming({ ...page, reaches: next, fault: false }, false);
}

export function reduceStartFlows(page: Page, a: StartAction): Page {
  const r = page.reaches;
  const s = r.flows;
  const at = (flows: Flows, tpl = r.tpl, screen = page.screen): Page => ({
    ...page,
    reaches: { ...r, flows, tpl },
    screen,
    fault: false,
  });
  switch (a.type) {
    case 'flows-start': {
      const onNew = page.screen === 'flow-new';
      const next = onSteps(s, onNew, (steps) =>
        steps.map((x) =>
          x.id === a.step ? { ...x, start: a.start, text: startById(a.start)?.step ?? x.text } : x,
        ),
      );
      return at(onNew ? next : carryStart(page, next));
    }
    case 'flows-waitlist-welcome': {
      const made = s.list.some((f) => f.id === WAITLIST_WELCOME);
      const list = made ? s.list : [...s.list, welcomeFlow()];
      const flows = { ...s, list, open: WAITLIST_WELCOME, stepOpen: '', edited: false };
      return at(flows, withWelcomeTemplate(r.tpl), 'flow');
    }
    case 'flows-welcome-sheet':
      return welcoming(page, true);
    case 'flows-welcome-close':
      return welcoming(page, false);
    case 'flows-welcome-on':
      return welcomeOn(page);
    case 'flows-paid-sample': {
      const list = s.list.map((f) => (f.id === 'thanks' ? paidFlow(f, page) : f));
      const flows = { ...s, list, open: 'thanks', stepOpen: '', edited: false };
      return at(flows, withPaidThanks(r.tpl), 'flow');
    }
  }
}
