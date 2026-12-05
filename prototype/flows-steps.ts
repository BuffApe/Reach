/** A flow's steps as the recipe draws them, and the settings each one's sheet offers (C-068, SEND-03). */
import type { FlowStepRow, FlowStepSetting } from '../apps/app/src/screens/FlowView.tsx';
import { HOWS, LINES, type Source, type StepRec, WHO } from './data/flows.ts';
import { READY_MADE } from './data/product-data.ts';
import { templates } from './data/templates.ts';
import { timingRow } from './flows-timing-steps.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { startRow } from './start-props.ts';
import type { Page } from './store.ts';
import { currentOf, findTemplate, versionsOf } from './templates-store.ts';

type Key = 'template' | 'line' | 'wait' | 'who' | 'how' | 'check';

/**
 * What a step says under its title: a send step's email (its opening, with each `{variable}` a chip)
 * and the line it goes from, how long a wait is, or whom it tells and how. A step that tells her of
 * a reply, in a flow a reply stops, says both happen (C-144).
 */
function wordsOf(
  s: StepRec,
  page: Page,
  c: Common,
  replyStops: boolean,
): { body?: string; detail?: string } {
  const { t } = c;
  if (s.act === 'send') {
    const tpl = s.template ? findTemplate(page.reaches.tpl, s.template) : undefined;
    const now = tpl
      ? versionsOf(page.reaches.tpl, tpl.id).find(
          (v) => v.n === currentOf(page.reaches.tpl, tpl.id),
        )
      : undefined;
    return {
      ...(now ? { body: now.body } : {}),
      detail: t('app.flows.send.from', { line: s.line ?? '' }),
    };
  }
  if (s.act === 'tell') {
    const how = t(`app.flows.hows.${s.how ?? 'push'}`);
    const both = Boolean(s.reply) && replyStops;
    if (s.who === 'maya') {
      return { detail: t(both ? 'app.flows.tell.you.reply' : 'app.flows.tell.you', { how }) };
    }
    const who = WHO.find((x) => x.id === s.who)?.name ?? '';
    return { detail: t(both ? 'app.flows.tell.line.reply' : 'app.flows.tell.line', { who, how }) };
  }
  return s.detail ? { detail: s.detail } : {};
}

type Named = { id: string; name: string };
const ready = (x: Named) => (READY_MADE as readonly string[]).includes(x.id);

/**
 * A send step's email (C-135), one choice as rows: her templates first, then the emails Reach
 * wrote (the ones a flow had before hers) under a quiet head of their own.
 */
function emailOf(
  s: StepRec,
  c: Common,
  all: readonly Named[],
  set: (value: string) => void,
): FlowStepSetting {
  const options = (list: readonly Named[]) =>
    list.map((x) => ({ id: x.id, label: x.name || c.t('app.tpl.new') }));
  return {
    id: 'template',
    label: c.t('app.flows.step.yours'),
    options: options(all.filter((x) => !ready(x))),
    more: { label: c.t('app.flows.step.reach'), options: options(all.filter(ready)) },
    rows: true,
    selected: s.template ?? '',
    onSelect: set,
  };
}

/**
 * The settings an open step offers: which template and line, who and how. A wait's and a decide
 * step's are their own (C-138, `timingRow`).
 */
function settingsOf(
  s: StepRec,
  c: Common,
  set: (key: Key, value: string) => void,
  all: readonly Named[],
): FlowStepSetting[] {
  const { t } = c;
  const pick = (
    id: Key,
    label: string,
    options: { id: string; label: string }[],
    selected = '',
  ) => ({
    id,
    label,
    options,
    selected,
    onSelect: (value: string) => set(id, value),
  });
  if (s.act === 'send') {
    return [
      emailOf(s, c, all, (value) => set('template', value)),
      pick(
        'line',
        t('app.flows.step.line'),
        LINES.map((l) => ({ id: l, label: l })),
        s.line,
      ),
    ];
  }
  if (s.act === 'tell') {
    return [
      pick(
        'who',
        t('app.flows.step.who'),
        WHO.map((w) => ({ id: w.id, label: w.id === 'maya' ? t('app.flows.who.you') : w.name })),
        s.who,
      ),
      pick(
        'how',
        t('app.flows.step.how'),
        HOWS.map((h) => ({ id: h, label: t(`app.flows.how.${h}`) })),
        s.how,
      ),
    ];
  }
  return [];
}

/** The recipe's steps, each with what its sheet offers; a send step with a template can be previewed. */
export function stepRows(
  steps: readonly StepRec[],
  page: Page,
  c: Common,
  dispatch: Dispatch,
  /** Where the flow comes from, so its first step shows the start chosen (C-136). */
  source?: Source,
  /** Whether a reply stops it, so a step that tells her of one says so (C-144). */
  replyStops = false,
): FlowStepRow[] {
  // Her own templates first, the newest at the start, then the sample ones.
  const all = [...[...page.reaches.tpl.drafts].reverse(), ...templates];
  return steps.map((s) => ({
    id: s.id,
    kind: s.kind,
    title: s.text,
    ...wordsOf(s, page, c, replyStops),
    settings: settingsOf(
      s,
      c,
      (key, value) => dispatch({ type: 'flows-set', step: s.id, key, value }),
      all,
    ),
    canPreview: s.act === 'send' && Boolean(s.template),
    // A wait reads its timing back and opens its own sheet; a decide step its check (C-138).
    ...timingRow(s, steps, c, dispatch, page.reaches.flows.waitDraft),
    // Its first step says what starts it, and its sheet picks it (C-136).
    ...startRow(s, page, c, dispatch, source),
  }));
}
