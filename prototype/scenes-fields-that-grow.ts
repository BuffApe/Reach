// Fields that grow as you write (C-134): every field that moved to `WritingField`, each holding a
// long made-up text on a phone (the reply and a note docked on the thread, a new email, what to tell
// people with its release note, the update's draft, a template's body, the investor update read
// before it goes, the onboarding answers, a topic's words and the waitlist's reward), the thread's
// composer card on a tablet and a computer, and what to tell people on a computer, where ⌘↵ drafts.
// Sample text, in English.
import {
  intent,
  investorMore,
  newEmail,
  note,
  releaseNote,
  reply,
  reward,
  templateBody,
  topicAbout,
  updateMore,
  what,
  who,
} from './data/fields-that-grow.ts';
import { answers } from './data/maya.ts';
import type { InboxAction } from './inbox-store.ts';
import { one, type Scene, tap } from './scene-kit.ts';
import { body } from './scenes-card-parts.ts';
import { frameScene, onceScene } from './scenes-founders-kit.ts';
import { inboxScene as at } from './scenes-inbox-kit.ts';
import { draft, entry } from './scenes-send.ts';
import { template } from './scenes-templates.ts';
import { adding, mine } from './scenes-topics.ts';

const typed = (text: string): InboxAction => ({ type: 'inbox-draft', text });
const asNote: InboxAction = { type: 'inbox-mode', mode: 'note' };

type Props = Record<string, Record<string, unknown>>;

/** A scene from a named state, with its props changed: what only this scene shows. */
const changed = (scene: Scene, change: (props: Props) => Props): Scene =>
  ({ ...scene, props: change(scene.props as Props) }) as Scene;

/** The investor update read whole, with one more paragraph she wrote into it. */
const investorRead = changed(
  onceScene(
    'fields-that-grow-investor',
    'Fields that grow · the investor update, read whole',
    'once-investor-sheet',
  ),
  (p) => ({ ...p, sheet: { ...p.sheet, value: `${String(p.sheet?.value)}\n\n${investorMore}` } }),
);

/**
 * Just after the waitlist went on, she changes the reward before anyone joins for it: its sheet open
 * over the waitlist, her new words in it.
 */
const rewardEdit = changed(
  frameScene('fields-that-grow-reward', 'Fields that grow · the waitlist’s reward', 'waitlist-on'),
  (p) => ({
    ...p,
    waitlist: {
      ...p.waitlist,
      rewardSheet: { value: reward, onChange: tap, onSave: tap, onClose: tap },
    },
  }),
);

const phone: Scene[] = [
  at(
    'fields-that-grow',
    'Fields that grow · a long reply, docked on a phone',
    'inbox-thread',
    'phone',
    [typed(reply)],
  ),
  at('fields-that-grow-note', 'Fields that grow · a long note to Sam', 'inbox-thread', 'phone', [
    asNote,
    typed(note),
  ]),
  at(
    'fields-that-grow-new-email',
    'Fields that grow · a new email',
    'inbox-write-typing',
    'phone',
    [{ type: 'inbox-write-body', text: newEmail }],
  ),
  one('fields-that-grow-send', 'Fields that grow · what to tell people', 'ShellSendView', {
    ...entry,
    intent,
    note: releaseNote,
    recent: [],
  }),
  one('fields-that-grow-update', 'Fields that grow · the update’s draft', 'ShellUpdateView', {
    ...draft,
    body: `${body}\n\n${updateMore}`,
  }),
  one('fields-that-grow-template', 'Fields that grow · a template’s body', 'ShellTemplateView', {
    ...template,
    body: templateBody,
    writing: true,
    changed: true,
  }),
  investorRead,
  {
    key: 'fields-that-grow-questions',
    title: 'Fields that grow · the onboarding answers',
    surface: 'app',
    view: 'QuestionsView',
    props: {
      ...answers,
      what,
      who,
      onName: tap,
      onWhat: tap,
      onWho: tap,
      onVoice: tap,
      onDone: tap,
      onBack: tap,
    },
  } as Scene,
  one('fields-that-grow-topic-add', 'Fields that grow · a new topic’s words', 'ShellTopicAddView', {
    ...adding,
    name: 'Beta invites',
    about: topicAbout,
  }),
  one('fields-that-grow-topic', 'Fields that grow · a topic’s words', 'ShellTopicView', {
    ...mine,
    editAbout: topicAbout,
    changed: true,
  }),
  rewardEdit,
];

const wider: Scene[] = [
  at(
    'fields-that-grow-tablet',
    'Fields that grow · tablet, the thread’s composer',
    'inbox-thread',
    'tablet',
    [typed(reply)],
  ),
  at(
    'fields-that-grow-desktop',
    'Fields that grow · computer, the thread’s composer',
    'inbox-thread',
    'desktop',
    [typed(reply)],
  ),
  {
    ...one(
      'fields-that-grow-send-desktop',
      'Fields that grow · computer, what to tell people',
      'ShellSendView',
      { ...entry, intent, note: releaseNote, recent: [] },
    ),
    frame: 'desktop',
  } as Scene,
];

export const fieldsGrowScenes: Scene[] = [...phone, ...wider];

const step = (scene: string, caption: string) => ({ scene, caption });

/** Every field that grows, one after another, as the founder writes long. */
export const fieldsGrowFlows = [
  {
    key: 'fields-that-grow',
    title: 'Fields that grow as you write',
    steps: [
      step(
        'fields-that-grow',
        'A long reply: the field grows with it, and Send stays at its foot.',
      ),
      step('fields-that-grow-note', 'A note to the team grows the same way, on the cream.'),
      step(
        'fields-that-grow-new-email',
        'A new email: the body fills the room left, every line shown.',
      ),
      step(
        'fields-that-grow-send',
        'What to tell people: three lines from the start, and it grows.',
      ),
      step('fields-that-grow-update', 'The update’s draft shows every line; the page scrolls.'),
      step('fields-that-grow-template', 'A template’s body grows as she writes it.'),
      step('fields-that-grow-investor', 'The investor update reads whole before it goes.'),
      step(
        'fields-that-grow-questions',
        'The onboarding answers are sentences, so their fields grow.',
      ),
      step('fields-that-grow-topic-add', 'A new topic’s words, every line in view.'),
      step('fields-that-grow-topic', 'A topic’s words, changed, every line in view.'),
      step('fields-that-grow-reward', 'The waitlist’s reward, in her own words.'),
      step('fields-that-grow-tablet', 'On a tablet the thread’s composer grows from two lines.'),
      step('fields-that-grow-desktop', 'On a computer too, up to eight lines.'),
      step(
        'fields-that-grow-send-desktop',
        'On a computer, ⌘↵ drafts what to tell people, as Draft it says beside it.',
      ),
    ],
  },
];
