/**
 * One flow as the views take it (C-068, C-138): where its people come from, its counts and cost,
 * the list beside it, and the open flow's props. No view is imported here, so the scenes (which
 * the console draws without React Native) read the same props as the prototype's app.
 */
import type { FlowViewProps } from '../apps/app/src/screens/FlowView.tsx';
import { spentText } from './cost-words.ts';
import { perEmail } from './data/facts.ts';
import type { FlowRec } from './data/flows.ts';
import { eventWords } from './data/flows-people.ts';
import { audienceOf } from './flow-audience.ts';
import { inItNow, openFlowNow } from './flow-now.ts';
import { countsOf } from './flow-tally.ts';
import { stepRows } from './flows-steps.ts';
import { runningLike } from './flows-store.ts';
import { addProps, stopsProps } from './flows-timing-steps.ts';
import { stopsOf } from './flows-timing-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { notConnectedOf } from './start-props.ts';
import type { Page } from './store.ts';

export type Props = { page: Page; dispatch: Dispatch; c: Common };

/** How long ago, in her language: minutes under an hour, otherwise hours. */
export function ago(minutes: number, c: Common): string {
  const f = new Intl.RelativeTimeFormat(c.locale, { numeric: 'auto' });
  return minutes < 60 ? f.format(-minutes, 'minute') : f.format(-Math.round(minutes / 60), 'hour');
}

/** Where the people come from, and when the last one came in, in her words, not the event's code name. */
function sourceText(f: FlowRec, c: Common): string {
  const s = f.source;
  const when = s.agoMinutes === undefined ? '' : ago(s.agoMinutes, c);
  const event = eventWords[s.event ?? ''] ?? s.event ?? '';
  if (s.kind === 'list') return c.t('app.flows.source.list');
  if (s.kind === 'waitlist') return c.t('app.starts.source.waitlist');
  if (s.kind === 'stripe') {
    return when ? c.t('app.flows.source.stripeAgo', { when }) : c.t('app.flows.source.stripe');
  }
  if (!s.connected) return c.t('app.flows.source.notConnected', { event });
  return when
    ? c.t('app.flows.source.event', { event, when })
    : c.t('app.flows.source.eventNone', { event });
}

/** "In it now 4 · Finished 14 · Replied 2", and "Stopped 2" once a rule stopped it for someone. */
export const counts = countsOf;

/** The open flow, with its "stops for" rule applied to the people in it. */
export const openFlow = openFlowNow;

/** What it costs per email, from her balance, and what it has spent so far. */
const costText = (f: FlowRec, page: Page, c: Common) =>
  c.t('app.flows.cost.body', {
    rate: perEmail(c.locale),
    balance: c.money(page.balance),
    sent: f.sent,
    spent: spentText(f.sent, c),
  });

/**
 * Where a flow's people come from opens the right place: People, Stripe, her product's events, or
 * her waitlist's playbook (C-136).
 */
function sourceOpen(f: FlowRec, c: Common, dispatch: Dispatch) {
  const k = f.source.kind;
  if (k === 'waitlist') return () => dispatch({ type: 'playbook-open', id: 'waitlist' });
  return c.go(k === 'list' ? 'people' : k === 'stripe' ? 'stripe' : 'events');
}

/** The flows as the list shows them, on its own or beside the open one on the desk (SEND-13). */
export const flowList = ({ page, dispatch, c }: Props) => ({
  rows: page.reaches.flows.list.map((f) => ({
    id: f.id,
    name: f.name,
    recipe: f.steps.map((s) => s.text).join(' · '),
    state: f.status,
    end: f.sent > 0 ? c.t('app.flows.sent', { count: f.sent }) : undefined,
  })),
  onOpen: (id: string) => dispatch({ type: 'flows-open', id }),
  onNew: () => dispatch({ type: 'flows-new' }),
  onTemplates: c.go('templates'),
});

/** The open flow as the view takes it: the screen and the scenes both read this (C-138). */
export function flowProps({ page, dispatch, c }: Props): FlowViewProps | undefined {
  const s = page.reaches.flows;
  const f = openFlow(page);
  if (!f) return undefined;
  const held = f.people.filter((x) => x.state === 'held').map((x) => x.name.split(' ')[0] ?? '');
  const names = new Intl.ListFormat(c.locale, { style: 'long', type: 'conjunction' }).format(held);
  const now = inItNow(f);
  return {
    list: { ...flowList({ page, dispatch, c }), open: f.id },
    name: f.name,
    state: f.status,
    summary: c.t('app.flows.lead', { who: f.entry, rate: perEmail(c.locale) }),
    source: sourceText(f, c),
    connected: f.source.connected,
    notConnected: notConnectedOf(f, page, c),
    exit: f.exit,
    counts: counts(f, c),
    cost: costText(f, page, c),
    offNote: c.t('app.flows.offNote', { now }),
    duplicate: runningLike(s, f)?.name,
    audience: audienceOf(f, page, c),
    hold: f.holds > 0 ? c.t('app.flows.hold.body', { names, name: f.holdVar ?? '' }) : undefined,
    onFix: f.holds > 0 && f.template ? () => dispatch({ type: 'flows-fix' }) : undefined,
    startedBy:
      f.transactional && f.template
        ? c.t('app.flows.startedByProduct', { template: f.template })
        : undefined,
    steps: stepRows(f.steps, page, c, dispatch, f.source, stopsOf(s, f.id, f).reply),
    stops: stopsProps(page, f.id, dispatch, f),
    onChoose: (step, option) => dispatch({ type: 'flows-choose', step, option }),
    editing: s.stepOpen || undefined,
    removed: s.removed?.step.text,
    edited: s.edited,
    turnOnAgain: s.edited && s.wasOn === f.id,
    load: c.load,
    offline: c.offline,
    onBack: c.go('flows'),
    onRetry: c.onRetry,
    onToggle: () => dispatch({ type: f.status === 'off' ? 'flows-on' : 'flows-off' }),
    onSource: sourceOpen(f, c, dispatch),
    onPeople: c.go('flow-people'),
    onStep: (step) => dispatch({ type: 'flows-step', step }),
    onCloseStep: () => dispatch({ type: 'flows-step-close' }),
    onPreview: (step) => {
      const id = f.steps.find((x) => x.id === step)?.template;
      if (!id) return;
      dispatch({ type: 'tpl-open', id });
      dispatch({ type: 'tpl-preview' });
    },
    onMove: (step, delta) => dispatch({ type: 'flows-move', step, delta }),
    onRemove: (step) => dispatch({ type: 'flows-remove', step }),
    onUndo: () => dispatch({ type: 'flows-undo-remove' }),
    onDismissRemoved: () => dispatch({ type: 'flows-removed-seen' }),
    // Add a step offers a wait, a decide or telling her (C-144).
    ...addProps(page, dispatch),
  };
}
