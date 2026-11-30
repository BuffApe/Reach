/**
 * What "Turn on" starts (C-033, J4 step 4): the recipe on the screen as a flow (C-065). Its steps
 * in her order and her words, the decide step's pick as the flow's filter, and the trigger's source
 * and who gets in. The template's own flow gives only what the recipe doesn't show: the send step's
 * line, a wait's length, the exit and the topic.
 */
import type { RecipeStep } from '../design/components/Recipe.tsx';
import type { FlowRec, StepRec } from './data/flow-types.ts';
import type { PlaybookNeed, PlaybookRec, Reach } from './data/playbooks.ts';
import { playbookById, triggers } from './data/playbooks-own.ts';

/** The flow a playbook starts, by its own id. */
export const flowIdOf = (id: string) => `pb-${id}`;

/** A decide step's pick. */
export const pickOf = (r: RecipeStep) => r.options?.find((o) => o.id === r.chosen);

/** A step she added says what it does; "Tell me" is the one she can add. */
const told: Partial<StepRec> = { act: 'tell', who: 'maya', how: 'push' };

/** A recipe step as the flow keeps it: her words, her pick, and the template's settings for it. */
export function recOf(r: RecipeStep, base?: StepRec): StepRec {
  const pick = pickOf(r);
  return {
    ...(r.kind === 'do' && !base ? told : {}),
    ...base,
    id: r.id,
    kind: r.kind,
    text: pick ? `${r.title}: ${pick.label}` : r.title,
    detail: r.body ?? r.detail,
  };
}

/** Who it reaches, by the pick when one narrows it. */
export function reachOf(p: PlaybookRec, steps: readonly RecipeStep[]): Reach {
  const pick = steps.map(pickOf).find(Boolean);
  return (pick ? p.reachBy?.[pick.id] : undefined) ?? p.reach;
}

/** What her picks need before it can turn on: a month off needs a yes to offers (PLAY-06). */
export const needsOf = (p: PlaybookRec, steps: readonly RecipeStep[]): PlaybookNeed | undefined =>
  steps.map((s) => p.needsBy?.[pickOf(s)?.id ?? '']).find(Boolean);

/** The flow a playbook starts when she turns it on: her recipe, running, with nobody in it yet. */
export function flowFrom(id: string, steps: readonly RecipeStep[]): FlowRec | undefined {
  const p = playbookById(id);
  if (!p?.flow || needsOf(p, steps) || p.later) return undefined;
  const base = new Map(p.flow.steps.map((x) => [x.id, x]));
  const start = steps.find((s) => s.kind === 'when')?.title;
  const when = triggers.find((t) => t.title === start);
  return {
    ...p.flow,
    ...(when ? { entry: when.entry, source: when.source } : {}),
    id: flowIdOf(id),
    name: p.name,
    status: 'running',
    steps: steps.map((r) => recOf(r, base.get(r.id))),
  };
}
