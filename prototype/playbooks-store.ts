/**
 * The playbooks slice of the prototype's store (C-033): which one is open, which are on, and the
 * recipe she checks before turning one on. Turning one on starts the recipe she sees as a flow
 * (C-065, `playbooks-flow.ts`) in her flows list, with nobody in it yet: nothing is sent while she
 * looks, and every later send goes through the gate as any flow's does. Once on, its steps don't
 * change; she turns it off to change them. Pure like the rest.
 */
import type { RecipeStep } from '../design/components/Recipe.tsx';
import type { FlowRec } from './data/flow-types.ts';
import { tellStep } from './data/playbooks.ts';
import { playbookById, triggers } from './data/playbooks-own.ts';
import { flowFrom, flowIdOf } from './playbooks-flow.ts';
import type { Screen } from './screen-names.ts';
import type { Page } from './store.ts';

export { flowIdOf } from './playbooks-flow.ts';

export interface Playbooks {
  open: string;
  /** Each playbook that is on, or was turned off; the starters are on from the start. */
  on: Record<string, 'on' | 'off'>;
  /** Just turned on: the switch's line says what happens next. */
  justOn: boolean;
  sentence: string;
  /** From a sentence: not made yet, made and waiting for "Looks right", read wrong, or checked. */
  made: 'none' | 'made' | 'cannot' | 'checked';
  /** Steps she changed, by playbook. */
  steps: Record<string, RecipeStep[]>;
  /** The step being edited in the sheet, its words, and a send step's whole email. */
  editing: string;
  editValue: string;
  editBody: string;
  /** The step she just removed and where it was, so the toast's Undo puts it back (SEND-04). */
  removed: { step: RecipeStep; index: number } | null;
  /** The link a shared playbook comes by, and whether it was opened. */
  link: string;
  linked: boolean;
}

export const noPlaybooks: Playbooks = {
  open: '',
  on: { triage: 'on', check: 'on' },
  justOn: false,
  sentence: '',
  made: 'none',
  steps: {},
  editing: '',
  editValue: '',
  editBody: '',
  removed: null,
  link: '',
  linked: false,
};

export type PlaybookAction =
  | { type: 'playbook-list' }
  | { type: 'playbook-open'; id: string }
  | { type: 'playbook-shared-new' }
  | { type: 'playbook-link'; text: string }
  | { type: 'playbook-link-open' }
  | { type: 'playbook-sentence-new' }
  | { type: 'playbook-sentence'; text: string }
  | { type: 'playbook-make' }
  | { type: 'playbook-trigger'; id: string }
  | { type: 'playbook-check' }
  | { type: 'playbook-on' }
  | { type: 'playbook-off' }
  | { type: 'playbook-choose'; step: string; option: string }
  | { type: 'playbook-move'; step: string; delta: -1 | 1 }
  | { type: 'playbook-remove'; step: string }
  | { type: 'playbook-undo-remove' }
  /** The removed step's toast left by itself: Undo is gone with it. */
  | { type: 'playbook-removed-seen' }
  | { type: 'playbook-add' }
  | { type: 'playbook-edit'; step: string }
  | { type: 'playbook-edit-value'; text: string }
  | { type: 'playbook-edit-body'; text: string }
  | { type: 'playbook-save' }
  | { type: 'playbook-close-edit' };

/** How many playbooks are on now, the starters among them. */
export const onCount = (s: Playbooks): number =>
  Object.values(s.on).filter((x) => x === 'on').length;

/** The open playbook's steps, as she has them now. */
export const stepsOf = (s: Playbooks, id = s.open): RecipeStep[] =>
  s.steps[id] ?? playbookById(id)?.steps ?? [];

/** Its steps can't change: it is on (or a starter, always on), or it comes after the first release. */
export function locked(s: Playbooks, id = s.open): boolean {
  const p = playbookById(id);
  return s.on[id] === 'on' || Boolean(p?.starter) || Boolean(p?.later);
}

/** What a sentence the sample AI can read becomes: one about paying, for now. */
const readable = (text: string) => /pay/i.test(text);

/** A step moves past another, never past what starts it: the trigger stays first. */
function move(steps: RecipeStep[], id: string, delta: -1 | 1): RecipeStep[] {
  const i = steps.findIndex((x) => x.id === id);
  const a = steps[i];
  const b = steps[i + delta];
  if (!a || !b || a.kind === 'when' || b.kind === 'when') return steps;
  const next = [...steps];
  next[i] = b;
  next[i + delta] = a;
  return next;
}

const closed = { editing: '', editValue: '', editBody: '' };

/** The recipe edits, on the open playbook's own steps, while it can change. */
function reduceSteps(s: Playbooks, a: PlaybookAction): Playbooks {
  if (locked(s)) return { ...s, ...closed };
  const change = (f: (steps: RecipeStep[]) => RecipeStep[]) => ({
    ...s,
    steps: { ...s.steps, [s.open]: f(stepsOf(s)) },
  });
  switch (a.type) {
    case 'playbook-choose':
      return change((all) => all.map((x) => (x.id === a.step ? { ...x, chosen: a.option } : x)));
    case 'playbook-move':
      return change((all) => move(all, a.step, a.delta));
    case 'playbook-remove': {
      const index = stepsOf(s).findIndex((x) => x.id === a.step && x.kind !== 'when');
      const step = stepsOf(s)[index];
      if (!step) return { ...s, ...closed };
      return {
        ...change((all) => all.filter((x) => x.id !== a.step)),
        ...closed,
        removed: { step, index },
      };
    }
    case 'playbook-undo-remove': {
      const r = s.removed;
      if (!r) return s;
      return {
        ...change((all) => [...all.slice(0, r.index), r.step, ...all.slice(r.index)]),
        removed: null,
      };
    }
    case 'playbook-add':
      return change((all) => [...all, { ...tellStep, id: `step-${all.length + 1}` }]);
    case 'playbook-edit': {
      const step = stepsOf(s).find((x) => x.id === a.step);
      return { ...s, editing: a.step, editValue: step?.title ?? '', editBody: step?.body ?? '' };
    }
    case 'playbook-edit-value':
      return { ...s, editValue: a.text };
    case 'playbook-edit-body':
      return { ...s, editBody: a.text };
    case 'playbook-save': {
      const next = change((all) =>
        all.map((x) =>
          x.id === s.editing
            ? { ...x, title: s.editValue, ...(x.body === undefined ? {} : { body: s.editBody }) }
            : x,
        ),
      );
      return { ...next, ...closed };
    }
    default:
      return { ...s, ...closed };
  }
}

/** A playbook can turn on: it starts a flow, a sentence is checked, and a shared one was opened. */
export const canTurnOn = (s: Playbooks, id = s.open): boolean =>
  Boolean(flowFrom(id, stepsOf(s, id))) &&
  (id !== 'sentence' || s.made === 'checked') &&
  (id !== 'shared' || s.linked);

const setFlow = (page: Page, id: string, f: (x: FlowRec) => FlowRec): FlowRec[] =>
  page.reaches.flows.list.map((x) => (x.id === flowIdOf(id) ? f(x) : x));

/** Turning on and off reach her flows; the rest stays in the slice. A week on is each one's own. */
function reducePage(page: Page, a: PlaybookAction): Page {
  const s = page.reaches.playbooks;
  const id = s.open;
  const withSlice = (playbooks: Playbooks, list = page.reaches.flows.list): Page => ({
    ...page,
    reaches: { ...page.reaches, playbooks, flows: { ...page.reaches.flows, list } },
  });
  if (a.type === 'playbook-on') {
    const flow = flowFrom(id, stepsOf(s));
    if (!flow || !canTurnOn(s)) return page;
    // On again, the same flow carries on, with the recipe as it is now for whoever gets in next.
    const had = page.reaches.flows.list.some((x) => x.id === flow.id);
    const list = had
      ? setFlow(page, id, (x) => ({ ...x, ...flow, ...counts(x), status: 'running' }))
      : [...page.reaches.flows.list, flow];
    return withSlice({ ...s, ...closed, on: { ...s.on, [id]: 'on' }, justOn: true }, list);
  }
  if (s.on[id] !== 'on' || playbookById(id)?.starter) return page;
  const list = setFlow(page, id, (x) => ({ ...x, status: 'off' }));
  return withSlice({ ...s, on: { ...s.on, [id]: 'off' }, justOn: false }, list);
}

/** What a flow has done and who is in it: turning it on again keeps them. */
const counts = (x: FlowRec) => ({
  finished: x.finished,
  replied: x.replied,
  sent: x.sent,
  people: x.people,
  holds: x.holds,
});

/** The sentence's steps once she picks what starts it: the trigger, and "Tell me" to build on. */
function fromTrigger(s: Playbooks, id: string): Playbooks {
  const t = triggers.find((x) => x.id === id);
  if (!t || s.made !== 'cannot') return s;
  const when: RecipeStep = { id: 'when', kind: 'when', title: t.title, detail: 'From now on' };
  return { ...s, made: 'made', steps: { ...s.steps, sentence: [when, tellStep] } };
}

export function reducePlaybooks(page: Page, a: PlaybookAction): Page {
  if (a.type === 'playbook-on' || a.type === 'playbook-off') return reducePage(page, a);
  const s = page.reaches.playbooks;
  const set = (playbooks: Playbooks): Page => ({
    ...page,
    reaches: { ...page.reaches, playbooks },
  });
  switch (a.type) {
    case 'playbook-list':
      return set({ ...s, ...closed, justOn: false });
    case 'playbook-open':
      return set({ ...s, ...closed, open: a.id, justOn: false, removed: null });
    case 'playbook-shared-new':
      return set({ ...s, ...closed, open: 'shared', link: '', linked: false, justOn: false });
    case 'playbook-link':
      return set({ ...s, link: a.text });
    case 'playbook-link-open':
      return s.link.trim() === '' ? page : set({ ...s, linked: true });
    case 'playbook-sentence-new': {
      const { sentence: _, ...steps } = s.steps;
      return set({ ...s, ...closed, open: 'sentence', sentence: '', made: 'none', steps });
    }
    case 'playbook-sentence':
      return set({ ...s, sentence: a.text });
    case 'playbook-make':
      if (s.sentence.trim() === '') return page;
      return set({ ...s, made: readable(s.sentence) ? 'made' : 'cannot' });
    case 'playbook-trigger':
      return set(fromTrigger(s, a.id));
    case 'playbook-check':
      return set({ ...s, made: s.made === 'made' ? 'checked' : s.made });
    case 'playbook-removed-seen':
      return set({ ...s, removed: null });
    default:
      return set(reduceSteps(s, a));
  }
}

/** The screen an action lands on. */
export function playbookScreen(a: PlaybookAction): Screen | undefined {
  switch (a.type) {
    case 'playbook-list':
      return 'playbooks';
    case 'playbook-open':
    case 'playbook-shared-new':
    case 'playbook-sentence-new':
      return 'playbook';
    default:
      return undefined;
  }
}
