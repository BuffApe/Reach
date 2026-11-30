/**
 * Flows, templates, and layouts and signatures as named states (C-068, C-069, C-088). Each is built
 * by playing real store actions, from the workspace with its first email sent and her address given.
 */
import { sampleAddress } from './data/topics.ts';
import type { FounderState } from './seeds-founders.ts';
import type { PlaybooksState } from './seeds-playbooks.ts';
import type { StarterState } from './seeds-starters.ts';
import { type Action, type Page, reduce } from './store.ts';

export { playbookSeeds } from './seeds-playbooks.ts';

/** The states of Reaches' flows, templates and look, and of its playbooks (C-033, C-082, C-034). */
export type ReachesState = FlowsState | PlaybooksState | StarterState | FounderState;

export type FlowsState =
  | 'flows-none'
  | 'flows-few'
  | 'flow-running'
  | 'flow-waiting'
  | 'flow-off'
  | 'flow-unconnected'
  | 'flow-people'
  | 'flow-step-send'
  | 'flow-step-wait'
  | 'flow-editing'
  | 'flow-new'
  | 'flow-sentence'
  | 'flow-cannot'
  | 'flow-template'
  | 'templates-list'
  | 'template-receipt'
  | 'template-held'
  | 'template-preview'
  | 'template-tested'
  | 'template-versions'
  | 'template-fallback'
  | 'template-new'
  | 'look'
  | 'look-layout'
  | 'look-signature'
  | 'look-saved'
  | 'look-undone'
  | 'look-no-address';

const G = 'prototype.group.flows';

/** The panel's words for each state. */
export const flowsStates = [
  { key: 'flows-none', label: 'prototype.state.flowsNone', group: G },
  { key: 'flows-few', label: 'prototype.state.flowsFew', group: G },
  { key: 'flow-running', label: 'prototype.state.flowRunning', group: G },
  { key: 'flow-waiting', label: 'prototype.state.flowWaiting', group: G },
  { key: 'flow-off', label: 'prototype.state.flowOff', group: G },
  { key: 'flow-unconnected', label: 'prototype.state.flowUnconnected', group: G },
  { key: 'flow-people', label: 'prototype.state.flowPeople', group: G },
  { key: 'flow-step-send', label: 'prototype.state.flowStepSend', group: G },
  { key: 'flow-step-wait', label: 'prototype.state.flowStepWait', group: G },
  { key: 'flow-editing', label: 'prototype.state.flowEditing', group: G },
  { key: 'flow-new', label: 'prototype.state.flowNew', group: G },
  { key: 'flow-sentence', label: 'prototype.state.flowSentence', group: G },
  { key: 'flow-cannot', label: 'prototype.state.flowCannot', group: G },
  { key: 'flow-template', label: 'prototype.state.flowTemplate', group: G },
  { key: 'templates-list', label: 'prototype.state.templatesList', group: G },
  { key: 'template-receipt', label: 'prototype.state.templateReceipt', group: G },
  { key: 'template-held', label: 'prototype.state.templateHeld', group: G },
  { key: 'template-preview', label: 'prototype.state.templatePreview', group: G },
  { key: 'template-tested', label: 'prototype.state.templateTested', group: G },
  { key: 'template-versions', label: 'prototype.state.templateVersions', group: G },
  { key: 'template-fallback', label: 'prototype.state.templateFallback', group: G },
  { key: 'template-new', label: 'prototype.state.templateNew', group: G },
  { key: 'look', label: 'prototype.state.look', group: G },
  { key: 'look-layout', label: 'prototype.state.lookLayout', group: G },
  { key: 'look-signature', label: 'prototype.state.lookSignature', group: G },
  { key: 'look-saved', label: 'prototype.state.lookSaved', group: G },
  { key: 'look-undone', label: 'prototype.state.lookUndone', group: G },
  { key: 'look-no-address', label: 'prototype.state.lookNoAddress', group: G },
] as const;

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

const go = (screen: 'flows' | 'templates' | 'look'): Action => ({ type: 'go', screen });

/** A page for one state; `base` is the workspace with its first email sent, on Home. */
export function seedFlows(state: FlowsState, base: Page): Page {
  const ready = play(
    base,
    { type: 'go', screen: 'postal' },
    { type: 'topics-address', address: sampleAddress },
    { type: 'topics-address-save' },
  );
  const receipt = play(ready, { type: 'tpl-open', id: 'receipt' });
  switch (state) {
    case 'flows-none':
      return play(ready, { type: 'flows-none' }, go('flows'));
    case 'flows-few':
      return play(ready, go('flows'));
    case 'flow-running':
      return play(ready, { type: 'flows-open', id: 'welcome' });
    case 'flow-waiting':
      return play(ready, { type: 'flows-open', id: 'trial' });
    case 'flow-off':
      // The trial flow, so the people in it are seen to wait where they are.
      return play(ready, { type: 'flows-open', id: 'trial' }, { type: 'flows-off' });
    case 'flow-unconnected':
      return play(ready, { type: 'flows-open', id: 'dark' });
    case 'flow-people':
      return play(
        ready,
        { type: 'flows-open', id: 'trial' },
        { type: 'go', screen: 'flow-people' },
      );
    // A step changes only while the flow is off (SEND-03): off, its pencil opens its sheet.
    case 'flow-step-send':
      return play(
        ready,
        { type: 'flows-open', id: 'welcome' },
        { type: 'flows-off' },
        { type: 'flows-step', step: 'mail' },
      );
    case 'flow-step-wait':
      return play(
        ready,
        { type: 'flows-open', id: 'trial' },
        { type: 'flows-off' },
        { type: 'flows-step', step: 'wait' },
      );
    case 'flow-editing':
      // A step of a recipe she is checking, its sheet open with its own settings.
      return play(
        ready,
        { type: 'flows-new' },
        {
          type: 'flows-sentence',
          text: "When someone's trial ends without paying, email them twice, then tell me.",
        },
        { type: 'flows-make' },
        { type: 'flows-step', step: 'mail' },
      );
    case 'flow-new':
      return play(ready, { type: 'flows-new' });
    case 'flow-sentence':
      return play(
        ready,
        { type: 'flows-new' },
        {
          type: 'flows-sentence',
          text: "When someone's trial ends without paying, email them twice, then tell me.",
        },
        { type: 'flows-make' },
      );
    case 'flow-cannot':
      return play(
        ready,
        { type: 'flows-new' },
        { type: 'flows-sentence', text: 'Make my customers love me.' },
        { type: 'flows-make' },
      );
    case 'flow-template':
      return play(ready, { type: 'flows-new' }, { type: 'flows-pick', id: 'welcome' });
    case 'templates-list':
      return play(ready, go('templates'));
    case 'template-receipt':
      return receipt;
    case 'template-held':
      return play(ready, { type: 'tpl-open', id: 'trial-nudge' });
    case 'template-preview':
      return play(receipt, { type: 'tpl-preview' });
    case 'template-tested':
      return play(receipt, { type: 'tpl-test' });
    case 'template-versions':
      return play(
        receipt,
        {
          type: 'tpl-body',
          text: 'Hi {first name}, thanks for your order. You paid {order total}. See you soon.',
        },
        { type: 'tpl-save' },
      );
    case 'template-fallback':
      return play(
        ready,
        { type: 'tpl-open', id: 'trial-nudge' },
        { type: 'tpl-fallback', text: 'current' },
      );
    case 'template-new':
      return play(ready, { type: 'tpl-new' });
    case 'look-undone':
      return play(
        ready,
        { type: 'look-open', id: 'layout-main' },
        { type: 'look-name', text: 'Lumen Notes email' },
        { type: 'look-save' },
        { type: 'look-undo' },
      );
    case 'look-no-address':
      // Before she has given her postal address (C-063).
      return play(base, { type: 'look-open', id: 'layout-main' });
    case 'look':
      return play(ready, go('look'));
    case 'look-layout':
      return play(ready, { type: 'look-open', id: 'layout-main' });
    case 'look-signature':
      return play(ready, { type: 'look-open', id: 'sig-support' });
    case 'look-saved':
      return play(
        ready,
        { type: 'look-open', id: 'layout-main' },
        { type: 'look-name', text: 'Lumen Notes email' },
        { type: 'look-save' },
      );
  }
}
