/**
 * The flows slice of the prototype's store (C-068): her flows and what each is doing, the one open
 * as a recipe she can edit, and a new one made from a template or a sentence that she checks before
 * it is turned on. Pure like the rest: a journey is these actions at once.
 */
import {
  type FlowRec,
  recipes,
  SENTENCE_MATCHES,
  type StepRec,
  sampleFlows,
  sentenceRecipe,
  starters,
} from './data/flows.ts';
import type { Stops, WaitDraft } from './data/timing.ts';
import type { Screen } from './screen-names.ts';

export interface Flows {
  list: FlowRec[];
  open: string;
  /** The open flow was changed by hand. */
  edited: boolean;
  /** A new flow: the sentence, where its steps came from, and the steps. */
  sentence: string;
  origin: 'none' | 'sentence' | 'template' | 'cannot';
  draft: StepRec[];
  template: string | null;
  /** The step whose sheet is open, to change its own settings, move it or remove it. */
  stepOpen: string;
  /** How many people the new recipe would include today. */
  matches: number;
  /** The step she just removed and where it was, so Undo puts it back. */
  removed: { step: StepRec; index: number } | null;
  /** The running flow she turned off from a new one, because both would send. */
  stopped: string | null;
  /** The flow she turned off while it was on: changed, it asks to be turned on again (C-135). */
  wasOn: string | null;
  /** Each flow's stop rules once she changed them (C-138, `flows-timing-store.ts`). */
  stops: Stops;
  /** A wait being set that can't be kept yet: its sheet shows it, the recipe keeps the last (C-138). */
  waitDraft?: WaitDraft;
  /** Add a step's sheet is open (C-144): a wait, a decide or telling her. */
  adding?: boolean;
}

export const noFlows: Flows = {
  list: sampleFlows(),
  open: '',
  edited: false,
  sentence: '',
  origin: 'none',
  draft: [],
  template: null,
  stepOpen: '',
  matches: 0,
  removed: null,
  stopped: null,
  wasOn: null,
  stops: { rules: {}, adding: '' },
};

export type FlowsAction =
  | { type: 'flows-none' }
  | { type: 'flows-open'; id: string }
  | { type: 'flows-new' }
  | { type: 'flows-sentence'; text: string }
  | { type: 'flows-make' }
  | { type: 'flows-pick'; id: string | null }
  | { type: 'flows-move'; step: string; delta: -1 | 1 }
  | { type: 'flows-remove'; step: string }
  | { type: 'flows-undo-remove' }
  /** The removed step's toast left by itself: Undo is gone with it. */
  | { type: 'flows-removed-seen' }
  | { type: 'flows-confirm' }
  | { type: 'flows-step'; step: string }
  | { type: 'flows-step-close' }
  | {
      type: 'flows-set';
      step: string;
      key: 'template' | 'line' | 'wait' | 'who' | 'how' | 'check';
      value: string;
    }
  | { type: 'flows-on' }
  | { type: 'flows-off' }
  /** From a new flow: turn off the running one that does the same job. */
  | { type: 'flows-duplicate-off' }
  /** A held send names a variable: open the template that has it. */
  | { type: 'flows-fix' };

/** The sample flow a new one is like: the trial for a sentence, or the template she picked. */
export const likeOf = (s: Flows) => (s.origin === 'sentence' ? 'trial' : s.template);

/** Where a new flow's people would come from, until she picks its start (C-136). */
export const likeSource = (s: Flows) => sampleFlows().find((f) => f.id === likeOf(s))?.source;

/**
 * The flow that does the same job as the new one, while it is on or she just turned it off here:
 * turning both on would send the same people both.
 */
export const duplicateOf = (s: Flows): FlowRec | undefined => {
  const id = likeOf(s);
  if (s.draft.length === 0) return undefined;
  return s.list.find((f) => f.id === id && (f.status !== 'off' || s.stopped === f.id));
};

/** A made flow that is off while the one it is like is on: turning it on would send twice. */
export const runningLike = (s: Flows, f: FlowRec): FlowRec | undefined =>
  f.status === 'off' && f.like
    ? s.list.find((x) => x.id === f.like && x.status !== 'off')
    : undefined;

/** What a sentence the sample AI can read becomes: only a trial, for now; anything else it cannot. */
const readable = (text: string) => /trial/i.test(text);

const move = (steps: StepRec[], id: string, delta: -1 | 1): StepRec[] => {
  const i = steps.findIndex((s) => s.id === id);
  const j = i + delta;
  const a = steps[i];
  const b = steps[j];
  if (!a || !b) return steps;
  const next = [...steps];
  next[i] = b;
  next[j] = a;
  return next;
};

/** Changes the steps being worked on: the new flow's draft, or the open flow's. */
export function onSteps(s: Flows, onNew: boolean, change: (steps: StepRec[]) => StepRec[]): Flows {
  if (onNew) return { ...s, draft: change(s.draft) };
  return {
    ...s,
    edited: true,
    list: s.list.map((f) => (f.id === s.open ? { ...f, steps: change(f.steps) } : f)),
  };
}

const stepsOf = (s: Flows, onNew: boolean) =>
  onNew ? s.draft : (s.list.find((f) => f.id === s.open)?.steps ?? []);

const setStatus = (s: Flows, status: FlowRec['status']): Flows => ({
  ...s,
  list: s.list.map((f) => (f.id === s.open ? { ...f, status } : f)),
});

/** `onNew`: the new-flow screen is open, so steps mean the draft. */
export function reduceFlows(s: Flows, a: FlowsAction, onNew: boolean): Flows {
  switch (a.type) {
    case 'flows-none':
      return { ...s, list: [] };
    case 'flows-fix':
      return s;
    case 'flows-open':
      return { ...s, open: a.id, stepOpen: '', edited: false, removed: null };
    case 'flows-new':
      return {
        ...s,
        stepOpen: '',
        removed: null,
        sentence: '',
        origin: 'none',
        draft: [],
        template: null,
        matches: 0,
        stopped: null,
      };
    case 'flows-duplicate-off': {
      const d = duplicateOf(s);
      if (!d) return s;
      return {
        ...s,
        stopped: d.id,
        list: s.list.map((f) => (f.id === d.id ? { ...f, status: 'off' } : f)),
      };
    }
    case 'flows-sentence':
      return { ...s, sentence: a.text };
    case 'flows-make':
      if (s.sentence.trim() === '') return s;
      return readable(s.sentence)
        ? {
            ...s,
            origin: 'sentence',
            draft: sentenceRecipe(),
            template: null,
            matches: SENTENCE_MATCHES,
          }
        : { ...s, origin: 'cannot', draft: [], template: null, matches: 0 };
    case 'flows-pick': {
      const steps = a.id ? recipes[a.id as keyof typeof recipes] : undefined;
      return {
        ...s,
        template: a.id,
        origin: steps ? 'template' : 'none',
        draft: steps ? [...steps] : [],
        matches: starters.find((x) => x.id === a.id)?.matches ?? 0,
      };
    }
    case 'flows-move':
      return onSteps(s, onNew, (steps) => move(steps, a.step, a.delta));
    case 'flows-remove': {
      const steps = stepsOf(s, onNew);
      const index = steps.findIndex((x) => x.id === a.step);
      const step = steps[index];
      if (!step) return s;
      return {
        ...onSteps(s, onNew, (all) => all.filter((x) => x.id !== a.step)),
        removed: { step, index },
        stepOpen: '',
      };
    }
    case 'flows-undo-remove': {
      const r = s.removed;
      if (!r) return s;
      return {
        ...onSteps(s, onNew, (all) => [...all.slice(0, r.index), r.step, ...all.slice(r.index)]),
        removed: null,
      };
    }
    case 'flows-removed-seen':
      return { ...s, removed: null };
    case 'flows-confirm': {
      // A recipe with nothing in it is not made yet.
      if (s.draft.length === 0) return s;
      const id = `flow-${s.list.length + 1}`;
      const like = sampleFlows().find((f) => f.id === likeOf(s));
      const steps = s.draft;
      const flow: FlowRec = {
        id,
        name:
          s.origin === 'sentence' ? 'Trial that ends without paying' : (like?.name ?? 'New flow'),
        status: 'off',
        steps,
        entry: like?.entry ?? 'Anyone you choose',
        exit: like?.exit ?? 'Stops for anyone who replies',
        stopsFor: like?.stopsFor ?? ['replies'],
        source: like?.source ?? { kind: 'list', connected: true },
        finished: 0,
        replied: 0,
        sent: 0,
        people: [],
        holds: 0,
        // Like the one it was made from; a new marketing flow is about product updates.
        topic: like ? like.topic : 'updates',
        like: like?.id,
      };
      return {
        ...s,
        list: [...s.list, flow],
        open: id,
        edited: false,
        origin: 'none',
        draft: [],
        stopped: null,
      };
    }
    case 'flows-on': {
      const f = s.list.find((x) => x.id === s.open);
      // A flow whose events are not connected has nobody to start it, so it stays off.
      if (!f?.source.connected) return s;
      return { ...setStatus(s, f.holds > 0 ? 'waiting' : 'running'), wasOn: null };
    }
    case 'flows-step':
      return { ...s, stepOpen: a.step };
    case 'flows-step-close':
      return { ...s, stepOpen: '' };
    case 'flows-set':
      return onSteps(s, onNew, (steps) =>
        steps.map((x) => (x.id === a.step ? { ...x, [a.key]: a.value } : x)),
      );
    case 'flows-off': {
      const on = s.list.some((f) => f.id === s.open && f.status !== 'off');
      return { ...setStatus(s, 'off'), wasOn: on ? s.open : s.wasOn };
    }
  }
}

/** The screen an action lands on. */
export function flowsScreen(a: FlowsAction): Screen | undefined {
  switch (a.type) {
    case 'flows-open':
    case 'flows-confirm':
      return 'flow';
    case 'flows-new':
      return 'flow-new';
    default:
      return undefined;
  }
}
