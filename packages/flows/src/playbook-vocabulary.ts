/**
 * What a playbook is made of (C-033). A playbook template is a short recipe (when, decide, do) for one
 * kind of founder or business; turning one on makes a flow (C-065) from the recipe the owner sees. The
 * template keeps what the engine needs (a step's wait, its choices' rules, what starts it); every word a
 * person reads comes from the catalog by key, in the language of the call.
 */
import type { TriggerInput } from './trigger-settings.ts';

/** Who a playbook is for: the founding team (first release) or a shop, a salon or a clinic (after it). */
export const AUDIENCES = ['founders', 'small-business'] as const;

/**
 * Where a playbook stands for this workspace: `ready` to turn on, `on`, turned `off`, `cannot` turn on yet
 * (something is missing), a `starter` that is always on and never sends by itself, or `later` (after the
 * first release: there to read, with no switch).
 */
export const PLAYBOOK_STATES = ['starter', 'ready', 'on', 'off', 'cannot', 'later'] as const;
export type PlaybookState = (typeof PLAYBOOK_STATES)[number];

/** The three kinds of step a recipe shows. */
export const SPEC_KINDS = ['when', 'decide', 'do'] as const;

/** What a `do` step does: wait, send an email, tell the owner, or something only a starter does. */
export const SPEC_ACTS = ['wait', 'send', 'tell', 'other'] as const;

/** One choice of a decide step; with a rule, a person it matches is left out (the run ends for them). */
export interface SpecOption {
  id: string;
  rule?: { tag: string };
  topic?: string;
}

/**
 * One step of a template. Its words are the catalog's, by key: `flows.playbook.<key>.<id>` is its title,
 * `.detail` its second line, `.body` a send step's whole email, and `.<option>` a choice's label.
 */
export interface SpecStep {
  id: string;
  kind: (typeof SPEC_KINDS)[number];
  act?: (typeof SPEC_ACTS)[number];
  /** A wait's length. */
  minutes?: number;
  unopened?: boolean;
  nudgeCheck?: boolean;
  template?: string;
  options?: SpecOption[];
  /** The choice made unless the owner picks another. */
  chosen?: string;
  detail?: boolean;
  body?: boolean;
}

/** What a template says besides its steps. */
export interface PlaybookSettings {
  /** The icon the list draws for it (a name from the app's icon set). */
  icon: string;
  channel: 'email' | 'text';
  /** The topic its emails are sent under; people who agreed to it are the only ones it reaches. */
  topic?: string;
  /** It cannot turn on until somebody has said yes to its topic. */
  needs?: 'consent';
  /** What starts the flow it makes; a starter or a playbook for later has none. */
  trigger?: TriggerInput;
}

/** What the owner saw and kept of a recipe when she turned it on: each step's place, words and pick. */
export interface KeptStep {
  id: string;
  title: string;
  body?: string;
  chosen?: string;
}

/** The most steps a recipe has, and the longest a step's words and an email may be. */
export const MAX_RECIPE_STEPS = 12;
export const MAX_TITLE = 300;
export const MAX_BODY = 20_000;

/** The id of a step the owner added ("Tell me"); it does nothing in the flow the engine runs. */
export const ADDED_STEP = /^step-\d{1,3}$/;

/** The catalog key of a playbook's own words (`name`, `line`, `words`, `reach.who`, ...). */
export const textKey = (key: string, part: string) => `flows.playbook.${key}.${part}`;

/** The catalog key of a step's words: its title, or its `detail`, `body` or `option.<choice>`. */
export const stepKey = (key: string, id: string, part = '') =>
  `flows.playbook.${key}.step.${id}${part ? `.${part}` : ''}`;
