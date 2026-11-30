/**
 * Playbooks that are not ready-made (C-033): one another founder shared, which arrives by its link,
 * with what Reach changed so it fits Lumen Notes; one Reach reads from her sentence; and what starts
 * a playbook, which Reach asks for when it can't read a sentence (J4). Sample content, in English.
 */
import type { Source } from './flow-types.ts';
import { empty, type PlaybookRec, playbooks, send, tell, tellStep } from './playbooks.ts';
import { laterPlaybooks } from './playbooks-later.ts';

const stripeSource: Source = { kind: 'stripe', connected: true };

/** From Stripe, from now on: nobody who paid before gets it. */
const stripe = {
  ...empty,
  exit: 'Stops after the email, or when they reply',
  stopsFor: ['replies'] as const,
  source: stripeSource,
  topic: 'updates',
};

/** What can start a playbook: Reach asks her to pick one when it can't read her sentence. */
export const triggers: readonly { id: string; title: string; entry: string; source: Source }[] = [
  {
    id: 'joins',
    title: 'Someone joins your list',
    entry: 'Anyone who joins your list from now on',
    source: { kind: 'list', connected: true },
  },
  {
    id: 'pays',
    title: 'A payment arrives in Stripe',
    entry: 'Anyone who pays you in Stripe from now on',
    source: stripeSource,
  },
  {
    id: 'cancels',
    title: 'Someone cancels in Stripe',
    entry: 'Anyone who cancels in Stripe from now on',
    source: stripeSource,
  },
];

/** A playbook another founder shared, as it arrives, and what Reach changed to fit Lumen Notes. */
export const shared = {
  by: 'Rafael Ortiz',
  business: 'Pinecone Forms',
  /** The link he sent her, which opens it. */
  link: 'https://reach.buffape.example/p/ask-why-after-a-cancel',
  playbook: {
    id: 'shared',
    icon: 'copy',
    name: 'Ask why after a cancel',
    line: 'A day after someone cancels, asks what got in the way and tells you the answer.',
    steps: [
      { id: 'when', kind: 'when', title: 'Someone cancels in Stripe', detail: 'From now on' },
      { id: 'wait', kind: 'do', title: 'Wait one day' },
      {
        id: 'mail',
        kind: 'do',
        title: 'Send "Can I ask what got in the way?"',
        detail: 'From hello@lumennotes.example',
        body: "Hi {first name}, I saw you cancelled Lumen Notes. Was there a note you couldn't find by asking? One line back helps.\n\nMaya",
      },
      tellStep,
    ],
    reach: {
      who: 'People who cancel from now on and agreed to product updates. Nobody who asked you to stop.',
      short: 'Who cancels from now on',
    },
    words:
      "Rafael's recipe, with the words written again from your website and what Reach knows. In your Lumen Notes email layout, signed by Maya.",
    flow: {
      ...stripe,
      steps: [
        { id: 'when', kind: 'when', text: 'Someone cancels in Stripe' },
        { id: 'wait', kind: 'do', act: 'wait', text: 'Wait one day', wait: '1d' },
        send('Send the Ask why email'),
        tell,
      ],
      entry: 'Anyone who cancels in Stripe from now on',
    },
  } satisfies PlaybookRec,
  /** What was theirs, and what it is now. */
  changes: [
    'Pinecone Forms → Lumen Notes',
    'Their question about forms → a question about finding notes, from your website',
    'Their address → hello@lumennotes.example, in your layout and signed by Maya',
  ],
};

/** A sentence, and the recipe Reach reads from it. */
export const playbookSentence = 'A week after someone pays, ask how it is going, then tell me.';

/** A sentence Reach can't read: it asks what starts it. */
export const unreadableSentence = 'Make them love me.';

export const sentencePlaybook: PlaybookRec = {
  id: 'sentence',
  icon: 'sparkles',
  name: 'A week after paying',
  line: 'A week after someone pays, asks how it is going and tells you when they reply.',
  steps: [
    { id: 'when', kind: 'when', title: 'A payment arrives in Stripe', detail: 'From now on' },
    { id: 'wait', kind: 'do', title: 'Wait one week' },
    {
      id: 'mail',
      kind: 'do',
      title: 'Send "How is Lumen Notes working for you?"',
      detail: 'From hello@lumennotes.example',
      body: 'Hi {first name}, you have been paying for Lumen Notes a week. Is it finding what you ask for?\n\nMaya',
    },
    tellStep,
  ],
  reach: {
    who: 'People who pay from now on and agreed to product updates. Nobody who asked you to stop.',
    short: 'Who pays from now on',
  },
  words: 'From your sentence and your website. In your Lumen Notes email layout, signed by Maya.',
  flow: {
    ...stripe,
    steps: [
      { id: 'when', kind: 'when', text: 'A payment arrives in Stripe' },
      { id: 'wait', kind: 'do', act: 'wait', text: 'Wait one week', wait: '1w' },
      send('Send the How is it going email'),
      tell,
    ],
    entry: 'Anyone who pays you in Stripe from now on',
  },
};

/** Every playbook she can open: the ready-made ones, the later ones, the shared and the sentence. */
export const allPlaybooks: readonly PlaybookRec[] = [
  ...playbooks,
  ...laterPlaybooks,
  shared.playbook,
  sentencePlaybook,
];

export const playbookById = (id: string): PlaybookRec | undefined =>
  allPlaybooks.find((p) => p.id === id);
