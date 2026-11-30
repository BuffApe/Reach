// What the AI did (C-032), /more/ai/record: a busy week, its first morning, nothing yet, a filed
// mail put back, switched off (Tomas's thread, and at 1440 the Shared list beside it), as Sam
// sees it, offline, loading and didn't load, on a phone and at 1440. Each scene is a named state
// played through the store and put into words as the app does (`ai-record-props.ts`), in English.
import { recordPropsOf } from './ai-record-props.ts';
import { inboxPropsOf } from './inbox-props.ts';
import { railOf } from './inbox-rows.ts';
import type { Scene } from './scene-kit.ts';
import { shell, tap } from './scene-kit.ts';
import { commonFor, sign } from './scenes-inbox-kit.ts';
import { seed } from './seeds.ts';
import type { AiMoreState } from './seeds-ai.ts';

const T = 'What the AI did';

/** A scene of the record from a state, on a phone or at 1440. */
function at(
  key: string,
  title: string,
  state: AiMoreState,
  frame: 'phone' | 'admin' = 'phone',
  load?: 'loading' | 'error',
): Scene {
  const page = seed(state);
  const c = {
    ...commonFor(page.net === 'offline' ? 'offline' : undefined),
    ...(load ? { load } : {}),
  };
  return {
    key,
    title: `${T} · ${title}`,
    surface: 'app',
    frame,
    view: 'ShellAiRecordView',
    props: { ...shell, ...recordPropsOf(page, c, tap) },
  } as Scene;
}

/** The inbox as one of the AI's states leaves it, on a phone or at 1440, as the app draws it. */
export function inboxAt(
  key: string,
  title: string,
  state: AiMoreState,
  frame: 'phone' | 'admin' = 'phone',
): Scene {
  const page = seed(state);
  const c = commonFor();
  const size = frame === 'phone' ? 'phone' : 'desktop';
  return {
    key,
    title,
    surface: 'app',
    frame,
    view: 'ShellInboxView',
    props: {
      ...shell,
      ...inboxPropsOf(page.inbox, page.screen, size, sign, c, tap),
      rail: railOf(page.inbox, c, tap),
    },
  } as Scene;
}

export const aiRecordScenes: Scene[] = [
  at('ai-record', 'a busy week', 'ai-record'),
  at('ai-record-first-day', 'its first morning', 'ai-record-first-day'),
  at('ai-record-empty', 'nothing yet', 'ai-record-empty'),
  at('ai-record-back', 'a filed mail put back', 'ai-record-back'),
  at('ai-record-off', 'switched off', 'ai-record-off'),
  inboxAt('ai-record-off-thread', `${T} · switched off, Tomas’s thread`, 'ai-record-off-thread'),
  at('ai-record-teammate', 'as Sam sees it', 'ai-record-teammate'),
  at('ai-record-offline', 'offline', 'ai-record-offline'),
  at('ai-record-loading', 'loading', 'ai-record', 'phone', 'loading'),
  at('ai-record-error', 'didn’t load', 'ai-record', 'phone', 'error'),
  at('ai-record-desktop', '1440, a busy week', 'ai-record', 'admin'),
  at('ai-record-desktop-back', '1440, a filed mail put back', 'ai-record-back', 'admin'),
  at('ai-record-desktop-off', '1440, switched off', 'ai-record-off', 'admin'),
  inboxAt(
    'ai-record-off-list',
    `${T} · 1440, switched off, Shared beside Tomas’s thread`,
    'ai-record-off-list',
    'admin',
  ),
];

export const aiRecordFlows = [
  {
    key: 'ai-record',
    title: 'What the AI did, and its switch',
    steps: [
      { scene: 'ai-record-empty', caption: 'Before any mail, it says what will be written here.' },
      {
        scene: 'ai-record-first-day',
        caption: 'Its first morning: three mails sorted, two drafts, nothing drawn yet.',
      },
      {
        scene: 'ai-record',
        caption:
          'A busy week: each mail’s face, what it did and went on, its cost, what became of it.',
      },
      { scene: 'ai-record-back', caption: 'A payout notice it filed: Put it back, and it is.' },
      {
        scene: 'ai-dial-off',
        caption: 'Switched off at the top of The AI: nothing new sorted or drafted.',
      },
      {
        scene: 'ai-record-off-thread',
        caption: 'Tomas’s thread: Maya switched it off, and its sort and waiting draft stay.',
      },
      {
        scene: 'ai-record-off-list',
        caption: 'At 1440, the Shared list keeps its sorts beside the same thread.',
      },
      {
        scene: 'ai-record-off',
        caption: 'The record says who switched it off; every row as it was.',
      },
      {
        scene: 'ai-record-teammate',
        caption: 'Sam reads it all; a draft on Maya’s mail waits for Maya.',
      },
      { scene: 'ai-record-offline', caption: 'Offline: it reads, and changes wait.' },
      { scene: 'ai-record-desktop', caption: 'At 1440, one line a row across the pane.' },
    ],
  },
];
