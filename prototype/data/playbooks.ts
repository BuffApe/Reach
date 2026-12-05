/**
 * Ready-made playbooks (C-033, `flows_playbook_template`), for Lumen Notes: each is a short recipe
 * (when, decide, do) with its words already written from her website and what Reach knows, in her
 * layout and the line's signature (C-069, C-088). Turning one on starts the recipe on the screen as
 * a flow (C-065), so it sends only through the gate, as every flow does. The first release's are a
 * founding team's (brief, Must do); the small-business ones come after it (`playbooks-later.ts`).
 * Sample content, in English, as her flows are.
 */
import type { IconName } from '@buffcore/ui';
import type { RecipeStep } from '../../design/components/Recipe.tsx';
import type { FlowRec, StepRec } from './flow-types.ts';
import { founderPlaybooks } from './playbooks-founders.ts';
import { welcome } from './welcome.ts';

/** What a playbook needs before it can turn on: people who said yes to its topic. */
export type PlaybookNeed = 'consent';

/** Who it reaches: in full, and in a few words for the line under its name. */
export interface Reach {
  who: string;
  short: string;
}

export interface PlaybookRec {
  id: string;
  icon: IconName;
  name: string;
  /** What it does for her, in one line. */
  line: string;
  /** One of the two starters, on from her first five minutes (C-082). */
  starter?: boolean;
  steps: RecipeStep[];
  /** Who it reaches, and who it never does, in her words. */
  reach: Reach;
  /** Who it reaches by the decide step's pick, when one narrows it. */
  reachBy?: Record<string, Reach>;
  /** Where its words came from, and how they look. */
  words: string;
  /** What it sends: an email unless it texts. */
  channel?: 'email' | 'text';
  /** What a decide step's pick needs before it can turn on: a month off needs a yes to offers. */
  needsBy?: Record<string, PlaybookNeed>;
  /**
   * It starts when someone signs up or joins: the days after that each of its emails goes, so a
   * new sign-up's first week is counted against her weekly limit (PLAY-06).
   */
  signUpDays?: readonly number[];
  /** For a shop, a salon or a clinic: after the first release (brief, Later). */
  later?: boolean;
  /** What turning it on starts, besides the recipe's steps (none for a starter). */
  flow?: Omit<FlowRec, 'id' | 'name' | 'status'>;
  /** Its waits by step (`3d`), when it has no flow yet, so its recipe reads them back (C-138). */
  waits?: Readonly<Record<string, string>>;
}

const from = 'hello@lumennotes.example';

/** A send step, from her hello@ line unless another is given. */
export const send = (text: string, line = from): StepRec => ({
  id: 'mail',
  kind: 'do',
  act: 'send',
  text,
  line,
});

export const tell: StepRec = {
  id: 'tell',
  kind: 'do',
  act: 'tell',
  text: 'Tell me if they reply',
  who: 'maya',
  how: 'push',
  reply: true,
};

/** The recipe's last step in most playbooks: a note on Home when someone replies (push comes with C-024). */
export const tellStep: RecipeStep = {
  id: 'tell',
  kind: 'do',
  title: 'Tell me if they reply',
  detail: 'A note on Home',
};

/** A flow that starts with nobody in it: nothing goes until someone new gets in. */
export const empty = { finished: 0, replied: 0, sent: 0, people: [], holds: 0 };

/** The two starters, on from the first flows (J1), and the founder playbooks ready to turn on. */
export const playbooks: readonly PlaybookRec[] = [
  {
    id: 'triage',
    icon: 'inbox',
    name: 'Inbox triage',
    line: 'Sorts what comes in and drafts replies you send yourself.',
    starter: true,
    // C-082: the AI's decide and draft steps (C-022), each kind on its dial (C-075).
    steps: [
      { id: 'when', kind: 'when', title: 'A message arrives', detail: 'At any of your addresses' },
      {
        id: 'sort',
        kind: 'decide',
        title: 'Sort it: a lead, support, money, angry, spam',
        detail: 'Each kind follows its dial in More › The AI',
      },
      { id: 'file', kind: 'do', title: 'File spam and machines’ mail quietly' },
      { id: 'draft', kind: 'do', title: 'Draft a reply for you to send' },
    ],
    reach: { who: 'Nobody: it never sends by itself.', short: 'Never sends by itself' },
    words: 'From what Reach knows about Lumen Notes, and your history with each person.',
  },
  {
    id: 'check',
    icon: 'shield-check',
    name: 'Check before send',
    line: 'Checks every email for consent, quiet hours and promises before it goes.',
    starter: true,
    // C-082: the gate's checks (C-061, C-063), read as a playbook; the law's can't be turned off.
    steps: [
      { id: 'when', kind: 'when', title: 'Anything is about to send', detail: 'Every email' },
      {
        id: 'check',
        kind: 'decide',
        title: 'Check who agreed, the hour, how many this week, the words and the cost',
      },
      { id: 'hold', kind: 'do', title: 'Hold it and say why, if one fails' },
    ],
    reach: { who: 'Everyone you send to.', short: 'Everything you send' },
    words: 'Your consent records, and what you have offered.',
  },
  // C-034: the welcome series, first of the founders' playbooks (brief, Must do). It took in C-033's
  // first-week check-in as its third email, so one sign-up gets one series (PLAY-06).
  welcome,
  // C-035 to C-037: the waitlist, the updates sent once, and the nudges. Beta feedback took in
  // "Ask beta users one question", and Trial ended "a month off" (PLAY-06).
  ...founderPlaybooks,
];

/** Who has said yes to offers today: nobody, since the import asked only about email (J1). */
export const OFFERS_ASKABLE = 287;

/** The prototype's clock a week on. */
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
