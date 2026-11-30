// The morning brief on Home (C-031): a busy morning, nothing come in yet, a quiet morning once she
// has worked through it, the AI switched off, as Sam sees it, loading, didn't load and offline, on
// a phone and at 1440. Each scene is a named state played through the store and put into words as
// the app puts it (`brief-props.ts`), in English, so a scene and the app say the same.
import { levelOf } from './balance-store.ts';
import { briefPropsOf } from './brief-props.ts';
import { maya } from './data/maya.ts';
import { samHue } from './data/send-as.ts';
import { homeDayOf } from './home-day.ts';
import { type Scene, shell, tap } from './scene-kit.ts';
import { commonFor } from './scenes-inbox-kit.ts';
import { seed } from './seeds.ts';
import type { BriefState } from './seeds-brief.ts';
import { emailOut, type Page } from './store.ts';

const T = 'Home · the morning brief';

/**
 * Whose Home it is: Maya's, or Sam's in the teammate's view. It gives what `homeWho` gives, but the
 * snapshot loads scenes in Node, and `sendas-owner.ts` reaches the app's components (Face.tsx).
 */
function briefWho(page: Page) {
  const sam = page.sendAs.viewer !== 'owner' && page.team.members.find((m) => m.role !== 'owner');
  if (sam)
    return { name: sam.name.split(/\s+/)[0] ?? sam.name, me: { name: sam.name, hue: samHue } };
  return { name: maya.firstName, me: { name: maya.name, hue: maya.hue } };
}

/**
 * Home from a state, on a phone or at 1440, with the brief as the app builds it; `scale` shows it
 * with her text larger, as a phone set to 130% does.
 */
function at(
  key: string,
  title: string,
  state: BriefState,
  frame: 'phone' | 'admin' = 'phone',
  scale?: number,
): Scene {
  const page = seed(state);
  const c = {
    ...commonFor(page.net === 'offline' || page.net === 'slow' ? page.net : undefined),
    ...(page.fault ? { load: 'error' as const } : {}),
  };
  const balance = c.money(page.balance);
  return {
    key,
    title: `${T} · ${title}`,
    surface: 'app',
    frame,
    ...(scale ? { scale } : {}),
    view: 'ShellHomeView',
    props: {
      ...shell,
      ...briefWho(page),
      // The setup's done line is the Owner's: Sam reads none of it (PEOPLE-13).
      owner: page.sendAs.viewer === 'owner',
      // The date, and "Good morning" at 8:20 AM in her time zone (HOME-05).
      ...homeDayOf(page.now, c.locale),
      balance,
      balanceLevel: levelOf(page.balance),
      siteRead: page.profile !== null,
      emailSent: emailOut(page.firstEmail),
      peopleCount: page.people.total,
      domain: 'ready',
      next: 'update',
      offline: c.offline,
      onBalance: tap,
      onNext: tap,
      onPeople: tap,
      brief: briefPropsOf(page, c, tap),
    },
  } as Scene;
}

export const briefScenes: Scene[] = [
  at('morning-brief', 'a busy morning', 'brief'),
  at('morning-brief-first', 'nothing has come in yet', 'brief-first'),
  at('morning-brief-quiet', 'a quiet morning: nothing needs her', 'brief-quiet'),
  at('morning-brief-off', 'the AI switched off', 'brief-off'),
  at('morning-brief-teammate', 'as Sam sees it', 'brief-teammate'),
  at('morning-brief-loading', 'loading', 'brief-loading'),
  at('morning-brief-error', 'didn’t load', 'brief-error'),
  at('morning-brief-offline', 'offline', 'brief-offline'),
  // Her phone's text at 130%: the three numbers still stand one height (LIVE-03).
  at('morning-brief-large', 'text at 130%', 'brief', 'phone', 1.3),
  at('morning-brief-desktop', '1440, a busy morning', 'brief', 'admin'),
  at('morning-brief-desktop-first', '1440, nothing has come in yet', 'brief-first', 'admin'),
  at('morning-brief-desktop-quiet', '1440, a quiet morning', 'brief-quiet', 'admin'),
  at('morning-brief-desktop-off', '1440, the AI switched off', 'brief-off', 'admin'),
  at('morning-brief-desktop-teammate', '1440, as Sam sees it', 'brief-teammate', 'admin'),
];

export const briefFlows = [
  {
    key: 'morning-brief',
    title: 'The morning brief',
    steps: [
      {
        scene: 'morning-brief-first',
        caption: 'Set up, and nothing has come in yet: it says what will be here.',
      },
      {
        scene: 'morning-brief',
        caption:
          '8:20 AM: what needs her, the mails waiting for days on top, and what the AI handled.',
      },
      {
        scene: 'ai-sort-and-draft',
        caption: 'Tomas, waiting since Monday: his thread, with the AI’s draft and For you?',
      },
      {
        scene: 'morning-brief-quiet',
        caption:
          'Once she has answered: nothing needs her, nothing waits, and what the AI did stays.',
      },
      {
        scene: 'morning-brief-off',
        caption: 'The AI switched off: who and when, and what it did since yesterday stays.',
      },
      { scene: 'morning-brief-teammate', caption: 'Sam’s brief: his own mail, the same at risk.' },
      {
        scene: 'morning-brief-offline',
        caption: 'Offline: it reads as of the last moment it had.',
      },
      {
        scene: 'morning-brief-desktop',
        caption: 'At 1440, the lists lead and the AI sits beside them.',
      },
    ],
  },
];
