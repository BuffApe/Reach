// The props behind C-138's scenes, "Timing you can set": Maya's onboarding flow played through the
// store from Reaches, then put into words as the prototype's app does (`flowProps`,
// `flowPeopleProps`), in English, so a scene and the app say the same. Sample text, in English.
import { starters } from './data/flows.ts';
import { onboardingSteps } from './data/timing.ts';
import { flowPeopleProps } from './flow-people-props.ts';
import { flowProps } from './flow-props.ts';
import { stepRows } from './flows-steps.ts';
import { stopsProps } from './flows-timing-steps.ts';
import { shell, tap } from './scene-kit.ts';
import { matchesBody } from './scenes-flow-parts.ts';
import { commonFor } from './scenes-inbox-kit.ts';
import { seed } from './seeds.ts';
import { type Action, type Page, reduce } from './store.ts';

const c = commonFor();

/** Her onboarding flow, off so its steps can change, then the actions a scene adds. */
export function onboarding(...more: Action[]): Page {
  const start: Action[] = [{ type: 'flows-timing-sample' }, { type: 'flows-off' }];
  return [...start, ...more].reduce(reduce, seed('section-reaches'));
}

/** The flow's screen as the app draws it, inside the shell. */
export function flowScene(page: Page): Record<string, unknown> {
  const p = flowProps({ page, dispatch: tap, c });
  if (!p) throw new Error('no open flow');
  return { ...shell, ...p };
}

/** Who is in it, and who it stopped for and why. */
export function peopleScene(page: Page): Record<string, unknown> {
  const p = flowPeopleProps({ page, dispatch: tap, c });
  if (!p) throw new Error('no open flow');
  return { ...shell, ...p };
}

/**
 * A new flow, step by step, with the same timing and its stop rules set before it is made: her
 * product's sign-up starts it, and nobody matches until it is on.
 */
export function newScene(): Record<string, unknown> {
  const page = seed('section-reaches');
  return {
    ...shell,
    templates: starters,
    selected: null,
    sentence: '',
    origin: 'none',
    steps: stepRows(onboardingSteps(), page, c, tap),
    stops: stopsProps(page, 'new', tap),
    matches: {
      text: 'Nobody matches today',
      who: 'Anyone who signs up in your app, from now on',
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
    onChoose: tap,
    onUndo: tap,
    onDismissRemoved: tap,
  };
}
