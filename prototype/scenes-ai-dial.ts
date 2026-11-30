// The AI (C-075, with C-032's switch), /more/ai: More's row for it; the cautious start on a busy
// week and before any mail; sales leads open, moved to Ask first, and the list after; angry
// messages, locked; spam, filed alone; the AI switched off, and the switch that didn't save; a move
// that didn't save; as Sam sees it; offline, loading and didn't load; Tomas's thread under Ask first
// and under Off; on a phone and at 1440. Each scene is a named state played through the store and
// put into words as the app does (`ai-dial-props.ts`), in English.
import { dialPropsOf } from './ai-dial-props.ts';
import { one, type Scene, shell, tap } from './scene-kit.ts';
import { inboxAt } from './scenes-ai-record.ts';
import { commonFor } from './scenes-inbox-kit.ts';
import { more } from './scenes-shell.ts';
import { seed } from './seeds.ts';
import type { AiMoreState } from './seeds-ai.ts';

const T = 'The AI';

/** A scene of the dial from a state, on a phone or at 1440. */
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
    view: 'ShellAiDialView',
    props: { ...shell, ...dialPropsOf(page, c, tap) },
  } as Scene;
}

export const aiDialScenes: Scene[] = [
  one('ai-dial-more', `${T} · More, with its row`, 'ShellMoreView', { ...more, onAi: tap }),
  at('ai-dial', 'the cautious start, a busy week', 'ai-dial'),
  at('ai-dial-first-day', 'before any mail', 'ai-dial-first-day'),
  at('ai-dial-open', 'sales leads, its dial open', 'ai-dial-open'),
  at('ai-dial-ask', 'sales leads on Ask first', 'ai-dial-ask'),
  at('ai-dial-moved', 'the list, sales leads moved', 'ai-dial-moved'),
  at('ai-dial-locked', 'angry messages, locked', 'ai-dial-locked'),
  at('ai-dial-spam', 'spam, filed alone', 'ai-dial-spam'),
  at('ai-dial-off', 'the AI switched off', 'ai-dial-off'),
  at('ai-dial-switch-failed', 'the switch didn’t save', 'ai-dial-switch-failed'),
  at('ai-dial-failed', 'a move that didn’t save', 'ai-dial-failed'),
  at('ai-dial-teammate', 'as Sam sees it', 'ai-dial-teammate'),
  at('ai-dial-offline', 'offline', 'ai-dial-offline'),
  at('ai-dial-loading', 'loading', 'ai-dial', 'phone', 'loading'),
  at('ai-dial-error', 'didn’t load', 'ai-dial', 'phone', 'error'),
  inboxAt(
    'ai-dial-thread-ask',
    `${T} · Tomas’s thread, sales leads on Ask first`,
    'ai-dial-thread-ask',
  ),
  inboxAt('ai-dial-thread-off', `${T} · Tomas’s thread, sales leads Off`, 'ai-dial-thread-off'),
  at('ai-dial-desktop', '1440, the cautious start', 'ai-dial', 'admin'),
  at('ai-dial-desktop-open', '1440, sales leads on Ask first', 'ai-dial-ask', 'admin'),
  at('ai-dial-desktop-locked', '1440, angry messages, locked', 'ai-dial-locked', 'admin'),
];

export const aiDialFlows = [
  {
    key: 'ai-dial',
    title: 'The AI’s dial',
    steps: [
      { scene: 'ai-dial-more', caption: 'More has a row for the AI.' },
      {
        scene: 'ai-dial',
        caption: 'Its switch on top, then each kind with what it got this week and its setting.',
      },
      {
        scene: 'ai-dial-open',
        caption: 'Sales leads: four settings, Alone later; each says its cost.',
      },
      {
        scene: 'ai-dial-ask',
        caption:
          'Ask first: a finished reply, and her one tap sends it. Maya moved it, and it says so.',
      },
      {
        scene: 'ai-dial-thread-ask',
        caption: 'On Tomas’s thread the draft card says Send to Tomas.',
      },
      { scene: 'ai-dial-thread-off', caption: 'On Off it offers no draft, and says why.' },
      { scene: 'ai-dial-moved', caption: 'The list says it, in the same words.' },
      {
        scene: 'ai-dial-locked',
        caption: 'Angry messages: locked, a draft at most, whatever their kind.',
      },
      { scene: 'ai-dial-spam', caption: 'Filing spam and machines’ mail is all it does alone.' },
      { scene: 'ai-dial-off', caption: 'Switched off: the dials wait, quiet, as they were.' },
      { scene: 'ai-dial-failed', caption: 'A move that didn’t save says so, with Try again.' },
      { scene: 'ai-dial-teammate', caption: 'Sam reads the dials; only Maya moves them.' },
      { scene: 'ai-dial-first-day', caption: 'Before any mail: the same start, nothing done yet.' },
      { scene: 'ai-dial-desktop', caption: 'At 1440, beside the rail.' },
    ],
  },
];
