// Your product's data in every email (C-135): her product sends `upgraded` with the plan and the
// total; Sources shows the event to copy, each event with what it carried and what it starts; she
// writes "Thanks for upgrading to {plan}, {first name}" with a fallback for each variable, picks
// them from what her product sent, and the preview reads her product's own words; her flow's Send
// step picks that template (hers first, then the emails Reach wrote), and a flow changed after it
// was on asks to be turned on again. An upgrade with no plan waits, says so on Sources and names it
// on the template. Sample text, in English; the props are in `product-data-scene-props.ts`.
import { starters } from './data/flows.ts';
import { lastEvents, lastEventsHeld, thanks } from './data/product-data.ts';
import { clock, exampleFor } from './product-data-props.ts';
import {
  ago,
  flowDesk,
  sendSheet,
  sources,
  templateDesk,
  thanksTemplate,
  upgradeFlow,
  upgradeSteps,
  w,
  writing,
} from './product-data-scene-props.ts';
import { one, type Scene, shell, tap } from './scene-kit.ts';
import { matchesBody, withOpen } from './scenes-flow-parts.ts';

const K = 'product-data-in-emails';
const T = 'Your product’s data';
type Frame = 'tablet' | 'desktop';
const framed = (scene: Scene, frame: Frame): Scene => ({ ...scene, frame }) as Scene;

/**
 * Wen's upgrade came in after her flow went on, without its plan: her email waits now, and goes
 * once plan has a fallback or her product sends it, as the caption by Save says.
 */
const wen = exampleFor(lastEventsHeld, 'upgraded');
const held = {
  ...thanksTemplate(lastEventsHeld),
  heldTitle: w.t('app.tpl.held.waits'),
  heldText: w.t('app.tpl.held.event', {
    name: 'plan',
    who: wen?.who ?? '',
    event: 'upgraded',
    time: clock('en', wen?.at ?? ''),
  }),
  saveNote: w.t('app.tpl.saveNote.waitingFor', {
    flows: thanks.flowName,
    who: wen?.who ?? '',
    name: 'plan',
  }),
};

/**
 * A new flow, step by step: her product's `upgraded` starts it, and its Send step sends her
 * template, its opening in view (its sheet is the `-flow` scene's).
 */
const flowNew = {
  ...shell,
  templates: starters,
  selected: null,
  sentence: '',
  origin: 'none',
  steps: withOpen(upgradeSteps(), 'mail', { settings: sendSheet() }),
  matches: {
    text: 'Nobody matches today',
    who: 'Anyone your product says upgraded, from now on',
    body: matchesBody(0),
    names: [],
    rest: [],
  },
  onSelect: tap,
  onSentence: tap,
  onMake: tap,
  onConfirm: tap,
  onAdd: tap,
  onStep: tap,
  onCloseStep: tap,
  onMove: tap,
  onRemove: tap,
  onUndo: tap,
  onDismissRemoved: tap,
};

/** On since 4:17 AM, then she moved its email to hello@: off until she turns it on again. */
const onAgain = {
  ...shell,
  ...upgradeFlow,
  edited: true,
  turnOnAgain: true,
  source: `From your product: when someone upgrades, last one ${ago(2)}`,
  steps: upgradeSteps('hello@lumennotes.example'),
};

export const productDataScenes: Scene[] = [
  one(K, `${T} · an upgrade with its plan and total, on Sources`, 'EventsView', {
    ...sources(lastEvents, false),
  }),
  framed(
    one(`${K}-example`, `${T} · the event to copy, for her app`, 'EventsView', {
      ...sources(lastEvents, false),
      exampleShown: 'fetch',
    }),
    'desktop',
  ),
  one(`${K}-write`, `${T} · she writes it, a fallback for each variable`, 'ShellTemplateView', {
    ...writing(lastEvents),
  }),
  one(`${K}-picker`, `${T} · the picker, with what her product sent`, 'ShellTemplateView', {
    ...writing(lastEvents),
    picking: true,
  }),
  framed(
    one(`${K}-preview`, `${T} · the preview in her product’s words`, 'ShellTemplateView', {
      ...thanksTemplate(lastEvents),
      list: templateDesk,
    }),
    'desktop',
  ),
  one(`${K}-flow-new`, `${T} · a new flow’s Send step picks her template`, 'ShellFlowNewView', {
    ...flowNew,
  }),
  framed(
    one(`${K}-flow`, `${T} · her flow’s Send step uses her template`, 'ShellFlowView', {
      ...shell,
      ...upgradeFlow,
      editing: 'mail',
      steps: withOpen(upgradeSteps(), 'mail', { settings: sendSheet() }),
      list: flowDesk,
    }),
    'desktop',
  ),
  one(`${K}-send`, `${T} · the Send step on a phone, her templates first`, 'ShellFlowView', {
    ...shell,
    ...upgradeFlow,
    editing: 'mail',
    steps: withOpen(upgradeSteps(), 'mail', { settings: sendSheet() }),
  }),
  one(`${K}-on-again`, `${T} · changed after it was on, turn it on again`, 'ShellFlowView', {
    ...onAgain,
  }),
  framed(
    one(`${K}-starts`, `${T} · upgraded starts ${thanks.flowName}; Wen’s waits`, 'EventsView', {
      ...sources(lastEventsHeld, true),
    }),
    'desktop',
  ),
  one(`${K}-held`, `${T} · an upgrade with no plan waits`, 'ShellTemplateView', held),
];

const s = (scene: string, caption: string) => ({ scene: `${K}${scene}`, caption });

/** The story, from her product's event to the email that uses it. */
export const productDataFlows = [
  {
    key: K,
    title: 'Your product’s data in every email',
    steps: [
      s('', 'Her product sends upgraded with a plan and a total. Sources shows it with both.'),
      s('-example', 'The event to copy, with her key: curl, or fetch for her app.'),
      s(
        '-write',
        'She writes “Thanks for upgrading to {plan}, {first name}”. First name falls back to “there”; plan has none, so a send without it waits.',
      ),
      s(
        '-picker',
        'Add a variable: what upgraded carries first, then her people’s fields; what other events carry is last, since an email using it would wait.',
      ),
      s(
        '-preview',
        'The preview reads her product’s own words: Priya’s plan and total, not a sample person’s.',
      ),
      s('-flow-new', 'A new flow from upgraded: its Send step picks her template.'),
      s(
        '-flow',
        'Her flow’s Send step is one choice: her templates first, then the emails Reach wrote.',
      ),
      s('-send', 'The same choice on a phone, in a bottom sheet.'),
      s('-on-again', 'Changed after it was on, it asks to be turned on again, with the button.'),
      s(
        '-starts',
        'On Sources, upgraded now starts Thanks for upgrading, and Wen’s upgrade says its email waits.',
      ),
      s(
        '-held',
        'Wen’s upgrade came without a plan: her email waits, and goes once plan has a fallback.',
      ),
    ],
  },
];
