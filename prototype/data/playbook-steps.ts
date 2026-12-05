/**
 * How the founders' playbooks write their steps (C-035 to C-037): from her shared hello@ line, for
 * people who get in from now on, as the recipe shows a send step and as the flow keeps it. Sample
 * content, in English, as her flows are.
 */
import type { RecipeStep } from '../../design/components/Recipe.tsx';
import type { StepRec } from './flow-types.ts';

export const from = 'hello@lumennotes.example';
export const fromNow = 'From now on: nobody already on it gets this';

/** A flow that starts with nobody in it: nothing goes until someone new gets in. */
export const empty = { finished: 0, replied: 0, sent: 0, people: [], holds: 0 };

/** A send step as the flow keeps it, with its template. */
export const send = (id: string, text: string, template?: string): StepRec => ({
  id,
  kind: 'do',
  act: 'send',
  text,
  ...(template ? { template } : {}),
  line: from,
});

/** The flow's last step: she is told, by a push (a note on Home until C-024); `reply` when a reply is what she is told (C-144). */
export const tellEnd = (text: string, reply = false): StepRec => ({
  id: 'tell',
  kind: 'do',
  act: 'tell',
  text,
  who: 'maya',
  how: 'push',
  ...(reply ? { reply } : {}),
});

/** A send step as the recipe shows it: its subject, her line, and the whole email. */
export const mail = (id: string, title: string, body: string): RecipeStep => ({
  id,
  kind: 'do',
  title: `Send “${title}”`,
  detail: `From ${from}`,
  body,
});
