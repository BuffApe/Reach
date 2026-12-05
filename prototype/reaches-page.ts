/**
 * What Reaches adds to the page after updates (C-068, C-069, C-088, C-033): her flows, her
 * templates, how her emails look, and the ready-made playbooks. One slice of the page, four small
 * stores, so the page's reducer stays short.
 */
import {
  carryStart,
  isStartAction,
  reduceStartFlows,
  type StartAction,
} from './flows-start-store.ts';
import { type Flows, type FlowsAction, flowsScreen, noFlows, reduceFlows } from './flows-store.ts';
import {
  afterFlows,
  guardDecides,
  isTiming,
  reduceTiming,
  type TimingAction,
} from './flows-timing-store.ts';
import {
  type FoundersAction,
  isFounders,
  type Nudges,
  noFounders,
  type Once,
  reduceFounders,
  type Waitlist,
} from './founders-page.ts';
import { type LookAction, type LookSlice, lookScreen, noLook, reduceLook } from './look-store.ts';
import {
  noPlaybooks,
  type PlaybookAction,
  type Playbooks,
  playbookScreen,
  reducePlaybooks,
} from './playbooks-store.ts';
import type { Page } from './store.ts';
import { noTpl, reduceTpl, type Tpl, type TplAction, tplScreen } from './templates-store.ts';
import {
  noWelcome,
  reduceWelcome,
  type Welcome,
  type WelcomeAction,
  withWelcome,
} from './welcome-store.ts';

export interface Reaches {
  flows: Flows;
  tpl: Tpl;
  look: LookSlice;
  playbooks: Playbooks;
  /** The welcome series' week, and whether it took over from her welcome flow (C-034). */
  welcome: Welcome;
  /** The waitlist and its page, the updates sent once, and the nudges (C-035 to C-037). */
  waitlist: Waitlist;
  once: Once;
  nudges: Nudges;
}

export const noReaches: Reaches = {
  flows: noFlows,
  tpl: noTpl,
  look: noLook,
  playbooks: noPlaybooks,
  welcome: noWelcome,
  ...noFounders,
};

export type ReachesAction =
  | FlowsAction
  | TimingAction
  | StartAction
  | TplAction
  | LookAction
  | PlaybookAction
  | WelcomeAction
  | FoundersAction;

export const isReaches = (a: { type: string }): a is ReachesAction =>
  /^(flows|tpl|look|playbook|welcome)-/.test(a.type) || isFounders(a);

/** The page after one of these actions. */
export function reduceReaches(page: Page, a: ReachesAction): Page {
  const r = page.reaches;
  if (a.type.startsWith('playbook-')) {
    const x = a as PlaybookAction;
    // The welcome series' rules sit around the frame's (C-034).
    const next = withWelcome(page, x, (p) => reducePlaybooks(p, x));
    return { ...next, screen: playbookScreen(x) ?? page.screen, fault: false };
  }
  if (a.type.startsWith('welcome-')) {
    return { ...reduceWelcome(page, a as WelcomeAction), fault: false };
  }
  // The waitlist, the updates sent once and the nudges (C-035 to C-037).
  if (isFounders(a)) return { ...reduceFounders(page, a), fault: false };
  if (a.type.startsWith('tpl-')) {
    const x = a as TplAction;
    return {
      ...page,
      reaches: { ...r, tpl: reduceTpl(r.tpl, x) },
      screen: tplScreen(x) ?? page.screen,
      fault: false,
    };
  }
  if (a.type.startsWith('look-')) {
    const x = a as LookAction;
    return {
      ...page,
      reaches: { ...r, look: reduceLook(r.look, x) },
      screen: lookScreen(x) ?? page.screen,
      fault: false,
    };
  }
  // What starts a flow (C-136): her pick, the waitlist's welcome, and her thank-you on Stripe.
  if (isStartAction(a)) return reduceStartFlows(page, a);
  // Timing you can set (C-138): a wait, a decide pick, stop rules, and her onboarding flow.
  if (isTiming(a)) {
    const onNew = page.screen === 'flow-new';
    const flows = guardDecides(reduceTiming(r.flows, a, onNew));
    const screen = a.type === 'flows-timing-sample' ? 'flow' : page.screen;
    return { ...page, reaches: { ...r, flows }, screen, fault: false };
  }
  const x = a as FlowsAction;
  if (x.type === 'flows-fix') {
    // The held send names its template: open it.
    const id = r.flows.list.find((f) => f.id === r.flows.open)?.template ?? '';
    return reduceReaches(page, { type: 'tpl-open', id });
  }
  const made = afterFlows(r.flows, reduceFlows(r.flows, x, page.screen === 'flow-new'));
  // A new flow comes from the start she picked for it (C-136).
  const flows = x.type === 'flows-confirm' ? carryStart(page, made) : made;
  // A recipe that is not made yet (a step still needs her pick) stays where it is.
  const stays = x.type === 'flows-confirm' && flows.list.length === r.flows.list.length;
  return {
    ...page,
    reaches: { ...r, flows },
    screen: stays ? page.screen : (flowsScreen(x) ?? page.screen),
    fault: false,
  };
}
