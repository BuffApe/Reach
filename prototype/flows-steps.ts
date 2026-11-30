/** A flow's steps as the recipe draws them, and the settings each one's sheet offers (C-068, SEND-03). */
import type { FlowStepRow, FlowStepSetting } from '../apps/app/src/screens/FlowView.tsx';
import { HOWS, LINES, type StepRec, WAITS, WHO } from './data/flows.ts';
import { templateById, templates } from './data/templates.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';
import { currentOf, versionsOf } from './templates-store.ts';

type Key = 'template' | 'line' | 'wait' | 'who' | 'how';

/**
 * What a step says under its title: a send step's email (its opening, with each `{variable}` a chip)
 * and the line it goes from, how long a wait is, or whom it tells and how.
 */
function wordsOf(s: StepRec, page: Page, c: Common): { body?: string; detail?: string } {
  const { t } = c;
  if (s.act === 'send') {
    const tpl = s.template ? templateById(s.template) : undefined;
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
  if (s.act === 'wait') return { detail: t(`app.flows.waits.${s.wait ?? '1d'}`) };
  if (s.act === 'tell') {
    const how = t(`app.flows.hows.${s.how ?? 'push'}`);
    if (s.who === 'maya') return { detail: t('app.flows.tell.you', { how }) };
    const who = WHO.find((x) => x.id === s.who)?.name ?? '';
    return { detail: t('app.flows.tell.line', { who, how }) };
  }
  return s.detail ? { detail: s.detail } : {};
}

/** The settings an open step offers: which template and line, how long, who and how. */
function settingsOf(
  s: StepRec,
  c: Common,
  set: (key: Key, value: string) => void,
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
      pick(
        'template',
        t('app.flows.step.template'),
        templates.map((x) => ({ id: x.id, label: x.name })),
        s.template,
      ),
      pick(
        'line',
        t('app.flows.step.line'),
        LINES.map((l) => ({ id: l, label: l })),
        s.line,
      ),
    ];
  }
  if (s.act === 'wait') {
    return [
      pick(
        'wait',
        t('app.flows.step.wait'),
        WAITS.map((w) => ({ id: w, label: t(`app.flows.wait.${w}`) })),
        s.wait,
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
): FlowStepRow[] {
  return steps.map((s) => ({
    id: s.id,
    kind: s.kind,
    title: s.text,
    ...wordsOf(s, page, c),
    settings: settingsOf(s, c, (key, value) =>
      dispatch({ type: 'flows-set', step: s.id, key, value }),
    ),
    canPreview: s.act === 'send' && Boolean(s.template),
  }));
}
