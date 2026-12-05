/**
 * A flow's stop rules (C-138), in one place for every flow: they reply (on unless she turns it off),
 * they do one of her product's events, and they unsubscribe (always, so not kept). A flow keeps none
 * until she changes them: until then it has the rules it starts with, and the trial and onboarding
 * nudges start with the events that always stopped them, so they behave as they did.
 */
import { FIRST_NOTE, ONBOARDING_NUDGE, PAID, TRIAL_NUDGE } from './nudge-vocabulary.ts';

export interface StopRules {
  reply: boolean;
  /** Her product's events, by name (`order_paid`). */
  events: string[];
}

/** The most events one flow stops on: each is one question before a step. */
export const MAX_STOP_EVENTS = 10;

/** What a flow starts with: a reply stops it, and a nudge's own event stops it too. */
export function startingStops(playbook: string | null | undefined): StopRules {
  if (playbook === TRIAL_NUDGE) return { reply: true, events: [PAID] };
  if (playbook === ONBOARDING_NUDGE) return { reply: true, events: [FIRST_NOTE] };
  return { reply: true, events: [] };
}

/** Rules as a flow keeps them: each event once, in the order she added them. */
export const keptStops = (rules: StopRules): StopRules => ({
  reply: rules.reply,
  events: [...new Set(rules.events)],
});

/** A flow's rules now: hers once she changed them, else what it started with. */
export const stopsOf = (flow: { stops?: StopRules | null; playbook?: string | null }): StopRules =>
  flow.stops ?? startingStops(flow.playbook);

/** The gate's reasons that mean they asked to stop: email and text. The run ends for them, always. */
export const UNSUBSCRIBED: readonly string[] = ['consentStopped', 'consentStoppedText'];
