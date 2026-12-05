/**
 * Timing you can set (C-138) on the recipe's rows: a wait reads its timing back ("Then, 3 hours
 * later") and opens its own sheet, which shows a wait that can't be kept yet while the row keeps the
 * last that fit; a decide step that checks "they did it while waiting" names the event it waited
 * for, with End here or Go on, and offers that check only after a wait for something; a playbook's
 * waits read back the same way; and the "Stop when…" card for a flow or playbook.
 */
import type { AddKind, FlowStepRow, FlowStopsProps } from '../apps/app/src/screens/FlowView.tsx';
import {
  timingDetail,
  timingWords,
  type WaitTiming,
  waitProblem,
  zoneWords,
} from '../apps/app/src/screens/flow-timing.ts';
import { decideDetail } from '../apps/app/src/screens/flow-timing-rows.ts';
import type { RecipeStep } from '../design/components/Recipe.tsx';
import type { FlowRec, StepRec } from './data/flow-types.ts';
import { workspace } from './data/maya.ts';
import { playbookById } from './data/playbooks-own.ts';
import { PLAYBOOK_STOPS, RECENT_EVENTS, timingFrom, type WaitDraft } from './data/timing.ts';
import type { Flows } from './flows-store.ts';
import { stopsOf, timingOf, waitedFor } from './flows-timing-store.ts';
import { flowIdOf } from './playbooks-flow.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

/**
 * What a decide step checks, as one list of choices: "They did setup_done while waiting" only when
 * the wait before it waits for something, and "They didn't open the last email".
 */
function checksOf(s: StepRec, event: string, c: Common, dispatch: Dispatch) {
  const { t } = c;
  const ids = event ? ['waited', 'unopened'] : ['unopened'];
  return {
    id: 'check',
    label: t('app.flows.decide.check'),
    rows: true,
    options: ids.map((id) => ({ id, label: t(`app.flows.decide.check.${id}`, { event }) })),
    selected: s.check === 'waited' && event ? 'waited' : 'unopened',
    onSelect: (value: string) => dispatch({ type: 'flows-set', step: s.id, key: 'check', value }),
  };
}

/** A decide step's words, pick and sheet (C-138): what it checks, then End here or Go on. */
function decideRow(s: StepRec, steps: readonly StepRec[], c: Common, dispatch: Dispatch) {
  const { t } = c;
  const at = steps.findIndex((x) => x.id === s.id);
  const event = waitedFor(steps, at);
  const chosen = s.chosen ?? 'end';
  const waited = s.check === 'waited' && Boolean(event);
  return {
    title: waited ? t('app.flows.decide.waited', { event }) : t('app.flows.decide.unopened'),
    options: ['end', 'go'].map((id) => ({ id, label: t(`app.flows.decide.${id}`) })),
    chosen,
    detail: decideDetail(c.t, chosen, waited, at === steps.length - 1),
    settings: [checksOf(s, event, c, dispatch)],
  };
}

/** A wait she is setting that can't be kept: her draft read back, or, with no length, that it can't. */
const heldWords = (w: WaitTiming, c: Common) =>
  waitProblem(w) === 'tooLong' ? timingWords(c.t, c.locale, w) : c.t('app.flows.wait.held');

/**
 * What a wait or a decide step adds to its row and its sheet; nothing for any other step. The row
 * reads the wait it keeps; the sheet shows `draft` while it can't be kept.
 */
export function timingRow(
  s: StepRec,
  steps: readonly StepRec[],
  c: Common,
  dispatch: Dispatch,
  draft?: WaitDraft,
): Partial<FlowStepRow> {
  if (s.act === 'wait') {
    const kept = timingOf(s);
    const held = draft?.step === s.id ? draft.timing : undefined;
    return {
      title: timingWords(c.t, c.locale, kept),
      detail: timingDetail(c.t, kept),
      // While a wait can't be kept, the sheet's heading reads back what she picked, never the wait
      // the row keeps; with no length yet, it says it can't be kept (C-144).
      ...(held ? { sheetTitle: heldWords(held, c) } : {}),
      settings: [],
      wait: {
        timing: held ?? kept,
        events: RECENT_EVENTS,
        zone: zoneWords(c.locale, workspace.timeZone),
        onChange: (patch) => dispatch({ type: 'flows-wait', step: s.id, patch }),
      },
    };
  }
  if (s.kind === 'decide' && s.check) return decideRow(s, steps, c, dispatch);
  return {};
}

/**
 * A playbook's waits read back as a flow's do (C-138): "Then, 2 days later", from the wait its
 * flow keeps, or its own before it has a flow. A wait she reworded keeps her words. A step that
 * tells her of a reply, when a reply stops it, says both happen (C-144): by her rules in `flows`
 * once she has the store's, else by the rules it starts with.
 */
export function readWaits(
  id: string,
  steps: readonly RecipeStep[],
  c: Common,
  flows?: Flows,
): RecipeStep[] {
  const p = playbookById(id);
  const rules = flows?.stops.rules[flowIdOf(id)] ?? PLAYBOOK_STOPS[id];
  const replyStops = rules ? rules.reply : Boolean(p?.flow?.stopsFor.includes('replies'));
  return steps.map((s) => {
    const was = p?.steps.find((x) => x.id === s.id);
    const told = p?.flow?.steps.find((x) => x.id === s.id && x.act === 'tell');
    if (told?.reply && replyStops && s.detail === was?.detail) {
      return { ...s, detail: c.t('app.playbook.tell.reply') };
    }
    const wait =
      p?.flow?.steps.find((x) => x.id === s.id && x.act === 'wait')?.wait ?? p?.waits?.[s.id];
    if (!wait || s.title !== was?.title) return s;
    return { ...s, title: timingWords(c.t, c.locale, timingFrom(wait)) };
  });
}

/** Add a step (C-144): its sheet, and a wait, a decide or telling her, each set in its own sheet. */
export const addProps = (page: Page, dispatch: Dispatch) => ({
  onAdd: () => dispatch({ type: 'flows-adding', on: true }),
  add: {
    open: Boolean(page.reaches.flows.adding),
    onPick: (act: AddKind) => dispatch({ type: 'flows-add', act }),
    onClose: () => dispatch({ type: 'flows-adding', on: false }),
  },
});

/** "Stop when…" for a flow (or the flow a playbook runs as), from the slice's rules. */
export function stopsProps(
  page: Page,
  id: string,
  dispatch: Dispatch,
  f?: FlowRec,
): FlowStopsProps {
  const s = page.reaches.flows;
  const r = stopsOf(s, id, f);
  return {
    reply: r.reply,
    events: r.events,
    recent: RECENT_EVENTS.filter((e) => !r.events.includes(e)),
    adding: s.stops.adding === id,
    onReply: (on) => dispatch({ type: 'flows-stop-reply', flow: id, on }),
    onAdding: () => dispatch({ type: 'flows-stop-adding', flow: id }),
    onAdd: (event) => dispatch({ type: 'flows-stop-add', flow: id, event }),
    onRemove: (event) => dispatch({ type: 'flows-stop-remove', flow: id, event }),
  };
}

/**
 * A playbook's "Stop when…" (C-138), under the flow it runs as: the welcome series and the trial
 * and onboarding nudges, each with the rules it had, now in one form she can change.
 */
export const playbookStops = (page: Page, id: string, dispatch: Dispatch) =>
  PLAYBOOK_STOPS[id] ? { stops: stopsProps(page, flowIdOf(id), dispatch) } : {};
