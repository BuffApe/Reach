/** A flow's steps as the screen says them (C-068): what each does in plain words, and the settings it opens with. */
import type { T } from '@buffcore/i18n';
import { WAIT_IDS } from 'flows-extension/contract';
import {
  durationOf,
  type Message,
  messageIdOf,
  rowId,
  type Step,
  startOf,
  type TemplateChoice,
  type Trigger,
  WHEN,
  waitIdOf,
} from 'flows-extension/recipe-page';
import type { FlowStepRow, FlowStepSetting, FlowWaitSetting } from './FlowView.tsx';
import { type StartsInput, startRowWords, startSetting } from './flow-starts.ts';
import { timingWords, type WaitTiming } from './flow-timing.ts';
import { decideRow, timingOfStep, waitRow } from './flow-timing-rows.ts';

/** One of her templates as a send step offers it (C-135), with the start of its words and its line. */
export interface TemplateOption extends TemplateChoice {
  opening: string;
  /** The line the template names; none goes from the workspace's own. */
  lineId?: string | null;
}

/**
 * What the screens know of the choices: the events a flow may start from, the messages Reach wrote
 * and her own templates (C-135), which a send step uses; and her email addresses, which its Sent
 * from picks (C-144), with the one an email goes from when nothing names one.
 */
export interface Choices {
  events: readonly { id: string; name: string }[];
  messages: readonly Message[];
  templates?: readonly TemplateOption[];
  lines?: readonly { id: string; address: string }[];
  fallbackLine?: string;
}

export type SettingKey = 'start' | 'template' | 'wait' | 'line';

/** The template a send step names, when it names one of hers. */
const templateOf = (choices: Choices, step: Step) =>
  step.kind === 'send' && step.settings.template
    ? choices.templates?.find((x) => x.id === step.settings.template)
    : undefined;

/**
 * The line an email send step goes from (C-144): her Sent from, else its template's, else the
 * workspace's own; none for a text, or before her lines are read.
 */
export const sendLineOf = (choices: Choices, step: Step) =>
  step.kind === 'send' && step.settings.channel === 'email'
    ? choices.lines?.find(
        (x) =>
          x.id ===
          (step.settings.line ?? templateOf(choices, step)?.lineId ?? choices.fallbackLine),
      )
    : undefined;

/** An event in her words: the name the choices give it, or the product's own name without its underscores. */
export const eventWords = (choices: Choices, event: string) =>
  choices.events.find((e) => e.id === event)?.name ?? event.replaceAll('_', ' ');

/** What starts the flow, as the first row says it. */
export function whenTitle(t: T, choices: Choices, trigger: Trigger): string {
  // Her waitlist's and Stripe's starts say where they come from (C-136): "Stripe says they paid".
  if (trigger.kind === 'event' && trigger.from) return t(`app.starts.step.${trigger.event}`);
  if (trigger.kind === 'event') return eventWords(choices, trigger.event);
  return t(`app.flows.row.when.${trigger.kind}`);
}

/** A length of time in her language: "2 days", "1 week". */
export function lengthWords(locale: string, minutes: number): string {
  const { n, unit } = durationOf(minutes);
  return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(n);
}

/** What a step is, in one line. */
export function stepTitle(t: T, locale: string, choices: Choices, step: Step): string {
  switch (step.kind) {
    case 'wait': {
      const s = step.settings;
      if ('minutes' in s)
        return t('app.flows.row.wait', { length: lengthWords(locale, s.minutes) });
      if ('until' in s) {
        const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
          new Date(s.until),
        );
        return t('app.flows.row.waitUntil', { date });
      }
      // Until a time, their time (C-138): "Then, at 9:00 AM their time".
      if ('at' in s) return timingWords(t, locale, timingOfStep(step) as WaitTiming);
      return t('app.flows.row.waitEvent', { event: eventWords(choices, s.event) });
    }
    case 'send':
      return t('app.flows.row.send', {
        subject: templateOf(choices, step)?.name ?? step.settings.subject,
      });
    case 'decide':
      return t('app.flows.row.decide');
    case 'tag':
      return t('app.flows.row.tag', { tag: step.settings.tag });
    case 'update':
      return t('app.flows.row.update', { field: step.settings.field, value: step.settings.value });
    case 'alert':
      return t('app.flows.row.alert');
  }
}

/**
 * What a step says besides its title, as the recipe draws it: a send step's email (its opening,
 * with each `{variable}` a chip) and the address it goes from (C-144), or how it goes; or what the
 * team is told.
 */
function stepWords(t: T, choices: Choices, step: Step): { body?: string; detail?: string } {
  if (step.kind === 'send') {
    const from = sendLineOf(choices, step);
    const detail = from
      ? t('app.flows.send.from', { line: from.address })
      : t('app.flows.row.by', { channel: t(`app.channel.${step.settings.channel}`) });
    // A step that names a template (C-069) shows the start of the version in use (C-135).
    const body = step.settings.body ?? templateOf(choices, step)?.opening;
    return body ? { body, detail } : { detail };
  }
  if (step.kind === 'alert') return { detail: step.settings.text };
  return {};
}

const pick = (
  id: SettingKey,
  label: string,
  options: { id: string; label: string }[],
  selected: string,
  set: (key: SettingKey, value: string) => void,
): FlowStepSetting => ({ id, label, options, selected, onSelect: (value) => set(id, value) });

/** The settings an open step offers: what starts the flow, which message, how long. */
function settingsOf(
  t: T,
  choices: Choices,
  step: Step | 'when',
  trigger: Trigger,
  set: (key: SettingKey, value: string) => void,
): FlowStepSetting[] {
  if (step === 'when') {
    // A time is kept as it is: it is not one of the starts this list can change to.
    if (trigger.kind === 'time') return [];
    return [
      pick(
        'start',
        t('app.flows.step.start'),
        [
          { id: 'manual', label: t('app.flows.row.when.manual') },
          ...choices.events.map((e) => ({ id: e.id, label: e.name })),
        ],
        startOf(trigger),
        set,
      ),
    ];
  }
  if (step.kind === 'send') {
    // Her templates, then the emails Reach wrote under their own head (C-135); one is chosen.
    const mine = (choices.templates ?? []).filter((x) => x.channel === step.settings.channel);
    // Sent from (C-144): the address an email goes from, one of hers.
    const from = sendLineOf(choices, step);
    const lines = (choices.lines ?? []).map((x) => ({ id: x.id, label: x.address }));
    const sentFrom = from ? [pick('line', t('app.flows.step.line'), lines, from.id, set)] : [];
    return [
      {
        ...pick(
          'template',
          t('app.flows.step.yours'),
          mine.map((x) => ({ id: x.id, label: x.name })),
          step.settings.template ?? messageIdOf(step, choices.messages) ?? '',
          set,
        ),
        rows: true,
        more: {
          label: t('app.flows.step.reach'),
          options: choices.messages.map((m) => ({ id: m.id, label: m.subject })),
        },
      },
      ...sentFrom,
    ];
  }
  if (step.kind === 'wait' && 'minutes' in step.settings) {
    return [
      pick(
        'wait',
        t('app.flows.step.wait'),
        WAIT_IDS.map((id) => ({ id, label: t(`app.flows.wait.${id}`) })),
        waitIdOf(step) ?? '',
        set,
      ),
    ];
  }
  return [];
}

/** A wait's sheet and a Decide's check (C-138), when the screen offers them. */
export interface TimingInput {
  /** Her product's last events and the business's zone, for every wait's sheet. */
  sheet: Pick<FlowWaitSetting, 'events' | 'zone'>;
  /** A wait she is setting that can't be kept yet, by its row. */
  draft?: { row: string; timing: WaitTiming };
  onWait: (row: string, patch: Partial<WaitTiming>) => void;
  onCheck: (row: string, check: string) => void;
}

interface RowsInput {
  t: T;
  locale: string;
  choices: Choices;
  trigger: Trigger;
  steps: readonly Step[];
  /** She changed a setting of a row. */
  onSet: (row: string, key: SettingKey, value: string) => void;
  timing?: TimingInput;
  /** The start picker (C-136): where each start comes from. Without it, the first row picks as before. */
  starts?: StartsInput;
}

/** The first row: what starts it, picked in its sheet among the starts (C-136), or from the events as before. */
function whenRow(i: RowsInput): FlowStepRow {
  const set = (key: SettingKey, value: string) => i.onSet(WHEN, key, value);
  const base = { id: WHEN, kind: 'when' as const, title: whenTitle(i.t, i.choices, i.trigger) };
  if (!i.starts || i.trigger.kind === 'time') {
    return { ...base, settings: settingsOf(i.t, i.choices, 'when', i.trigger, set) };
  }
  return {
    ...base,
    ...startRowWords(i.t, i.trigger),
    settings: [],
    start: startSetting(i.t, i.locale, i.trigger, i.starts, (id) => set('start', id)),
  };
}

/** What a wait or a Decide adds to its row (C-138); nothing without a timing input, or for another step. */
function timingOf(i: RowsInput, step: Step, at: number, id: string) {
  const x = i.timing;
  if (!x) return undefined;
  if (step.kind === 'wait') {
    const sheet = { ...x.sheet, onChange: (patch: Partial<WaitTiming>) => x.onWait(id, patch) };
    const draft = x.draft?.row === id ? x.draft.timing : undefined;
    return waitRow(i.t, i.locale, step, sheet, draft);
  }
  return decideRow(i.t, i.steps, at, (check) => x.onCheck(id, check));
}

/**
 * The recipe's steps: what starts it, then each step in order, each with what its sheet offers.
 * The first can only change what it starts from.
 */
export function stepRows(i: RowsInput): FlowStepRow[] {
  const when = whenRow(i);
  const rows = i.steps.map((step, at): FlowStepRow => {
    const id = rowId(at);
    return {
      id,
      kind: step.kind === 'decide' ? 'decide' : 'do',
      title: stepTitle(i.t, i.locale, i.choices, step),
      ...stepWords(i.t, i.choices, step),
      settings: settingsOf(i.t, i.choices, step, i.trigger, (key, value) =>
        i.onSet(id, key, value),
      ),
      ...timingOf(i, step, at, id),
    };
  });
  return [when, ...rows];
}
