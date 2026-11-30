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
  type Trigger,
  WHEN,
  waitIdOf,
} from 'flows-extension/recipe-page';
import type { FlowStepRow, FlowStepSetting } from './FlowView.tsx';

/** What the screens know of the fixed choices: the events a flow may start from and the messages a send step uses. */
export interface Choices {
  events: readonly { id: string; name: string }[];
  messages: readonly Message[];
}

export type SettingKey = 'start' | 'message' | 'wait';

/** An event in her words: the name the choices give it, or the product's own name without its underscores. */
export const eventWords = (choices: Choices, event: string) =>
  choices.events.find((e) => e.id === event)?.name ?? event.replaceAll('_', ' ');

/** What starts the flow, as the first row says it. */
export function whenTitle(t: T, choices: Choices, trigger: Trigger): string {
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
      return t('app.flows.row.waitEvent', { event: eventWords(choices, s.event) });
    }
    case 'send':
      return t('app.flows.row.send', { subject: step.settings.subject });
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
 * with each `{variable}` a chip) and how it goes, or what the team is told.
 */
function stepWords(t: T, step: Step): { body?: string; detail?: string } {
  if (step.kind === 'send') {
    const detail = t('app.flows.row.by', { channel: t(`app.channel.${step.settings.channel}`) });
    // A step that names a template (C-069) has no words of its own to start from.
    return step.settings.body === undefined ? { detail } : { body: step.settings.body, detail };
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
    return [
      pick(
        'message',
        t('app.flows.step.message'),
        choices.messages.map((m) => ({ id: m.id, label: m.subject })),
        messageIdOf(step, choices.messages) ?? '',
        set,
      ),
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

interface RowsInput {
  t: T;
  locale: string;
  choices: Choices;
  trigger: Trigger;
  steps: readonly Step[];
  /** She changed a setting of a row. */
  onSet: (row: string, key: SettingKey, value: string) => void;
}

/**
 * The recipe's steps: what starts it, then each step in order, each with what its sheet offers.
 * The first can only change what it starts from.
 */
export function stepRows(i: RowsInput): FlowStepRow[] {
  const when: FlowStepRow = {
    id: WHEN,
    kind: 'when',
    title: whenTitle(i.t, i.choices, i.trigger),
    settings: settingsOf(i.t, i.choices, 'when', i.trigger, (key, value) =>
      i.onSet(WHEN, key, value),
    ),
  };
  const rows = i.steps.map((step, at): FlowStepRow => {
    const id = rowId(at);
    return {
      id,
      kind: step.kind === 'decide' ? 'decide' : 'do',
      title: stepTitle(i.t, i.locale, i.choices, step),
      ...stepWords(i.t, step),
      settings: settingsOf(i.t, i.choices, step, i.trigger, (key, value) =>
        i.onSet(id, key, value),
      ),
    };
  });
  return [when, ...rows];
}
