/**
 * Timing you can set (C-138), the flows slice's own actions: a wait's timing, a decide step's pick,
 * and each flow's stop rules (they reply, they do something her product says, they unsubscribe),
 * kept by flow id; a playbook's under the flow it runs as (`pb-…`), a new flow's under `new` until
 * it is made. Her onboarding flow is the sample the journey starts from. A wait is kept only when
 * it fits (a year at most, never empty), and "they did it while waiting" only after a wait for
 * something. Add a step adds a wait, a decide or a step that tells her (C-144).
 */
import type { AddKind } from '../apps/app/src/screens/FlowAddStep.tsx';
import { type WaitTiming, waitProblem } from '../apps/app/src/screens/flow-timing.ts';
import type { FlowRec, StepRec } from './data/flow-types.ts';
import {
  FLOW_STOPS,
  ONBOARDING,
  onboardingFlow,
  PLAYBOOK_STOPS,
  RECENT_EVENTS,
  type StopRules,
  timingFrom,
} from './data/timing.ts';
import { type Flows, onSteps } from './flows-store.ts';

export type TimingAction =
  /** Her onboarding flow, a week on, open (the journey's start). */
  | { type: 'flows-timing-sample' }
  | { type: 'flows-wait'; step: string; patch: Partial<WaitTiming> }
  | { type: 'flows-choose'; step: string; option: string }
  | { type: 'flows-stop-reply'; flow: string; on: boolean }
  | { type: 'flows-stop-adding'; flow: string }
  | { type: 'flows-stop-add'; flow: string; event: string }
  | { type: 'flows-stop-remove'; flow: string; event: string }
  /** Add a step's sheet, opened, or closed with nothing added (C-144). */
  | { type: 'flows-adding'; on: boolean }
  /** Add a step: a wait, a decide or telling her, at the end, its own sheet open to set it. */
  | { type: 'flows-add'; act: AddKind };

const TIMING: ReadonlySet<string> = new Set([
  'flows-timing-sample',
  'flows-wait',
  'flows-choose',
  'flows-stop-reply',
  'flows-stop-adding',
  'flows-stop-add',
  'flows-stop-remove',
  'flows-adding',
  'flows-add',
]);
export const isTiming = (a: { type: string }): a is TimingAction => TIMING.has(a.type);

/** A wait's timing: what she set, else what the step kept before C-138. */
export const timingOf = (s: StepRec): WaitTiming => s.timing ?? timingFrom(s.wait);

/**
 * What the nearest wait before step `at` waited for: her product's event, or '' when that wait is
 * a while or a time (or there is none), so "they did it while waiting" has nothing to name.
 */
export function waitedFor(steps: readonly StepRec[], at: number): string {
  const wait = steps.slice(0, Math.max(0, at)).findLast((x) => x.act === 'wait');
  const w = wait ? timingOf(wait) : undefined;
  return w?.kind === 'event' ? w.event : '';
}

/** A decide that checks "they did it while waiting" with no wait for something before it checks the last email instead. */
function guardSteps(steps: StepRec[]): StepRec[] {
  const fixed = steps.map(
    (x, i): StepRec =>
      x.kind === 'decide' && x.check === 'waited' && !waitedFor(steps, i)
        ? { ...x, check: 'unopened' }
        : x,
  );
  return fixed.some((x, i) => x !== steps[i]) ? fixed : steps;
}

/** Every flow's decide steps, and the new one's, kept to what their waits can answer. */
export const guardDecides = (s: Flows): Flows => ({
  ...s,
  draft: guardSteps(s.draft),
  list: s.list.map((f) => {
    const steps = guardSteps(f.steps);
    return steps === f.steps ? f : { ...f, steps };
  }),
});

/**
 * A step Add a step makes (C-144), set in its own sheet: a wait of a day; a decide that ends it for
 * whoever did what the wait before it waited for (`guardSteps` checks the last email instead when
 * no wait before it waits for something); or a push to her.
 */
function newStep(act: AddKind, id: string): StepRec {
  if (act === 'wait') return { id, kind: 'do', act: 'wait', text: 'Wait', timing: timingFrom() };
  if (act === 'decide')
    return { id, kind: 'decide', text: 'Decide', check: 'waited', chosen: 'end' };
  return { id, kind: 'do', act: 'tell', text: 'Tell me', who: 'maya', how: 'push' };
}

/** The first `step-n` no step has yet. */
function freeId(steps: readonly StepRec[]): string {
  let n = steps.length + 1;
  while (steps.some((x) => x.id === `step-${n}`)) n++;
  return `step-${n}`;
}

/** A wait for something always names it: her product's newest event, until she picks another. */
const named = (w: WaitTiming): WaitTiming =>
  w.kind === 'event' && !w.event ? { ...w, event: RECENT_EVENTS[0] } : w;

/**
 * A change to a wait: kept on the step when it fits; else held as the sheet's draft, so the recipe
 * keeps the last wait that fit and the sheet's Done waits until it fits again.
 */
function setWait(s: Flows, onNew: boolean, step: string, patch: Partial<WaitTiming>): Flows {
  const steps = onNew ? s.draft : (s.list.find((f) => f.id === s.open)?.steps ?? []);
  const x = steps.find((y) => y.id === step);
  if (!x) return s;
  const from = s.waitDraft?.step === step ? s.waitDraft.timing : timingOf(x);
  const next = named({ ...from, ...patch });
  if (waitProblem(next)) return { ...s, waitDraft: { step, timing: next } };
  return { ...onStep(s, onNew, step, (y) => ({ ...y, timing: next })), waitDraft: undefined };
}

/** The rules a flow kept before C-138: a reply, and paying (her product's `order_paid`). */
const fromStopsFor = (f?: FlowRec): StopRules => ({
  reply: f ? f.stopsFor.includes('replies') : true,
  events: f?.stopsFor.includes('pays') ? ['order_paid'] : [],
});

/** A flow's stop rules now: hers once she changed them, else what it started with. */
export function stopsOf(s: Flows, id: string, f?: FlowRec): StopRules {
  return (
    s.stops.rules[id] ??
    FLOW_STOPS[id] ??
    PLAYBOOK_STOPS[id.replace(/^pb-/, '')] ??
    fromStopsFor(f ?? s.list.find((x) => x.id === id))
  );
}

const withRules = (s: Flows, id: string, change: (r: StopRules) => StopRules): Flows => ({
  ...s,
  stops: { ...s.stops, rules: { ...s.stops.rules, [id]: change(stopsOf(s, id)) } },
});

const onStep = (s: Flows, onNew: boolean, id: string, change: (x: StepRec) => StepRec) =>
  onSteps(s, onNew, (steps) => steps.map((x) => (x.id === id ? change(x) : x)));

export function reduceTiming(s: Flows, a: TimingAction, onNew: boolean): Flows {
  switch (a.type) {
    case 'flows-timing-sample': {
      const has = s.list.some((f) => f.id === ONBOARDING);
      const list = has ? s.list : [...s.list, onboardingFlow()];
      const open = { open: ONBOARDING, stepOpen: '', waitDraft: undefined };
      return { ...s, list, ...open, edited: false, removed: null };
    }
    case 'flows-wait':
      return setWait(s, onNew, a.step, a.patch);
    case 'flows-choose':
      return onStep(s, onNew, a.step, (x) => ({ ...x, chosen: a.option === 'go' ? 'go' : 'end' }));
    case 'flows-stop-reply':
      return withRules(s, a.flow, (r) => ({ ...r, reply: a.on }));
    case 'flows-stop-adding':
      return { ...s, stops: { ...s.stops, adding: s.stops.adding === a.flow ? '' : a.flow } };
    case 'flows-stop-add':
      return withRules(s, a.flow, (r) =>
        r.events.includes(a.event) ? r : { ...r, events: [...r.events, a.event] },
      );
    case 'flows-stop-remove':
      return withRules(s, a.flow, (r) => ({ ...r, events: r.events.filter((e) => e !== a.event) }));
    case 'flows-adding':
      return { ...s, adding: a.on };
    case 'flows-add': {
      const id = freeId(onNew ? s.draft : (s.list.find((f) => f.id === s.open)?.steps ?? []));
      const added = onSteps(s, onNew, (steps) => [...steps, newStep(a.act, id)]);
      return { ...added, adding: false, stepOpen: id, waitDraft: undefined };
    }
  }
}

/** A new flow, once made, keeps the stop rules she set before it was (`new`). */
function carryStops(before: Flows, after: Flows): Flows {
  const set = after.stops.rules.new;
  if (!set || after.open === before.open) return after;
  const { new: _, ...rest } = after.stops.rules;
  return { ...after, stops: { ...after.stops, rules: { ...rest, [after.open]: set } } };
}

/**
 * After any other flows action: a new flow keeps its stop rules, a wait's draft goes with its
 * sheet, and a decide step moved away from its wait (or left after a while) checks what it can.
 */
export function afterFlows(before: Flows, after: Flows): Flows {
  const made = carryStops(before, after);
  const draft = made.stepOpen === before.stepOpen ? made.waitDraft : undefined;
  return guardDecides({ ...made, waitDraft: draft });
}
