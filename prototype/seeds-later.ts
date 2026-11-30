/**
 * The later changes' named states, registered together so `seeds.ts` keeps to one job and its
 * size: kinds of people (C-115), keeping Gmail or Outlook (C-099), her domain receiving (C-101) and
 * keeping her provider for some inboxes (C-117), the AI's screens in More (C-032) and privacy
 * (C-042).
 */
import { type AiMoreState, aiMoreStates, isAiMoreState, seedAiMore } from './seeds-ai.ts';
import { type BriefState, briefStates, isBriefState, seedBrief } from './seeds-brief.ts';
import { type BuffApeState, buffapeStates, isBuffApeState, seedBuffApe } from './seeds-buffape.ts';
import { type ForwardState, forwardStates, isForwardState, seedForward } from './seeds-forward.ts';
import { isKindsState, type KindsState, kindsStates, seedKinds } from './seeds-kinds.ts';
import { isPrivacyState, type PrivacyState, privacyStates, seedPrivacy } from './seeds-privacy.ts';
import { isReceiveState, type ReceiveState, receiveStates, seedReceive } from './seeds-receive.ts';
import { isSplitState, type SplitState, seedSplit, splitStates } from './seeds-split.ts';
import type { Page } from './store.ts';

export type LaterState =
  | KindsState
  | ForwardState
  | ReceiveState
  | SplitState
  | AiMoreState
  | BriefState
  | BuffApeState
  | PrivacyState;

export const laterStates = [
  ...kindsStates,
  ...forwardStates,
  ...receiveStates,
  ...splitStates,
  ...aiMoreStates,
  ...briefStates,
  ...buffapeStates,
  ...privacyStates,
] as const;

export const isLaterState = (state: string): state is LaterState =>
  isKindsState(state) ||
  isForwardState(state) ||
  isReceiveState(state) ||
  isSplitState(state) ||
  isAiMoreState(state) ||
  isBriefState(state) ||
  isBuffApeState(state) ||
  isPrivacyState(state);

/** `ready` is where the sections begin (her address ready); `morning` the inbox after her update. */
export function seedLater(state: LaterState, ready: Page, morning: () => Page): Page {
  if (isKindsState(state)) return seedKinds(state, morning());
  if (isSplitState(state)) return seedSplit(state, ready);
  if (isAiMoreState(state)) return seedAiMore(state, ready);
  if (isBriefState(state)) return seedBrief(state, ready);
  // BuffApe's own workspace stands alone: none of Maya's (C-087).
  if (isBuffApeState(state)) return seedBuffApe(state);
  if (isPrivacyState(state)) return seedPrivacy(state, morning());
  return isReceiveState(state) ? seedReceive(state, ready) : seedForward(state, ready);
}
