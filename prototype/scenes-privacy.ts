// Privacy (C-042, More › Settings): a copy of the workspace in each state, finding the person, what
// Reach holds about Lena, "Forget Lena?" (with an old sign-in too), Lena in the hold and
// kept after all, the forget that ran with the copy it ended and its proof, Sam looking, offline and
// errors; on a phone and at 1440. Each scene is a named state of the prototype's store, its props
// built as the app builds them (`privacy-props.ts`), in English.
import type { PrivacyFindViewProps } from '../apps/app/src/screens/PrivacyFindView.tsx';
import type { PrivacyPersonViewProps } from '../apps/app/src/screens/PrivacyPersonView.tsx';
import type { PrivacyViewProps } from '../apps/app/src/screens/PrivacyView.tsx';
import { kindByName } from './kinds-store.ts';
import { findProps, personProps, privacyProps } from './privacy-props.ts';
import { type Scene, shell, tap } from './scene-kit.ts';
import { commonFor } from './scenes-inbox-kit.ts';
import { more } from './scenes-shell.ts';
import type { Common } from './screen-common.ts';
import { seed } from './seeds.ts';
import type { PrivacyState } from './seeds-privacy.ts';
import { type Action, type Page, reduce } from './store.ts';

type Frame = 'phone' | 'admin';

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/** What the screens read: English, the page's kinds, and the network as the scene has it. */
const commonOf = (page: Page, net?: 'offline' | 'slow'): Common => ({
  ...commonFor(net),
  kindOf: (name: string) => kindByName(page.kinds, name),
});

/** A state of the store, with any more steps and a look of its own (loading, failed, offline). */
type Look = { load?: 'loading' | 'error'; offline?: boolean };
const pageOf = (state: PrivacyState, more: Action[] = []) => play(seed(state), ...more);

/** Each view and the props it takes, so a scene's props are the view's own. */
type Views = {
  ShellPrivacyView: PrivacyViewProps;
  ShellPrivacyFindView: PrivacyFindViewProps;
  ShellPrivacyPersonView: PrivacyPersonViewProps;
};

const scene = <K extends keyof Views>(
  key: string,
  title: string,
  view: K,
  props: Views[K],
  frame: Frame,
): Scene =>
  ({ key, title, surface: 'app', view, props: { ...shell, ...props }, frame }) as unknown as Scene;

/** Privacy's own page, from a state. */
function hub(key: string, title: string, page: Page, look: Look = {}, frame: Frame = 'phone') {
  const c = commonOf(page, look.offline ? 'offline' : undefined);
  return scene(key, title, 'ShellPrivacyView', { ...privacyProps(page, c, tap), ...look }, frame);
}

function find(key: string, title: string, page: Page, frame: Frame = 'phone') {
  return scene(key, title, 'ShellPrivacyFindView', findProps(page, commonOf(page), tap), frame);
}

function person(key: string, title: string, page: Page, look: Look = {}, frame: Frame = 'phone') {
  const c = commonOf(page, look.offline ? 'offline' : undefined);
  const props = personProps(page, c, tap);
  if (!props) throw new Error(`${key}: nobody is open`);
  return scene(key, title, 'ShellPrivacyPersonView', { ...props, ...look }, frame);
}

/** Lena's forget, asked: the ask that didn't go through, with nothing changed. */
const failedAsk = (page: Page): Page => ({ ...page, privacy: { ...page.privacy, failed: true } });
/** Her sign-in is from this morning: the forget asks for a new one first. */
const stale = (page: Page): Page => ({ ...page, privacy: { ...page.privacy, stale: true } });

const first = pageOf('privacy');
/** At 1440: Maya's copy is ready and Lena's forget is in its hold. */
const busy = play(
  pageOf('privacy-forgetting'),
  { type: 'privacy-copy', about: 'workspace' },
  { type: 'privacy-made', ok: true },
  { type: 'go', screen: 'privacy' },
);
const forgotten = pageOf('privacy-forgotten', [{ type: 'privacy-proof', id: null }]);
/** Lena asked to stay after all: kept, back in People, and Requests says so. */
const kept = pageOf('privacy-forgetting', [
  { type: 'privacy-keep' },
  { type: 'go', screen: 'privacy' },
]);
/** "Forget Lena?" while a copy of the workspace is ready: it ends when the forget runs. */
const forgetWithCopy = pageOf('privacy-person', [
  { type: 'privacy-copy', about: 'workspace' },
  { type: 'privacy-made', ok: true },
  { type: 'privacy-forget' },
]);

export const privacyScenes: Scene[] = [
  hub('privacy-export-delete', 'Privacy · nothing asked yet', first),
  hub('privacy-export-delete-loading', 'Privacy · loading', first, { load: 'loading' }),
  hub('privacy-export-delete-error', 'Privacy · didn’t load', first, { load: 'error' }),
  hub('privacy-export-delete-offline', 'Privacy · offline', first, { offline: true }),
  hub('privacy-making', 'Privacy · the copy is being made', pageOf('privacy-making')),
  hub('privacy-ready', 'Privacy · the copy is ready', pageOf('privacy-ready')),
  hub('privacy-expired', 'Privacy · the download ended', pageOf('privacy-expired')),
  hub('privacy-failed', 'Privacy · the copy didn’t finish', pageOf('privacy-failed')),
  hub('privacy-sign-in', 'Privacy · sign in again first', pageOf('privacy-sign-in')),
  find('privacy-find', 'Find the person · people found', pageOf('privacy-find')),
  find(
    'privacy-find-none',
    'Find the person · nobody found',
    pageOf('privacy-find', [{ type: 'privacy-query', query: 'Ilse' }]),
  ),
  person('privacy-person', 'Lena · what Reach holds', pageOf('privacy-person')),
  person('privacy-forget', 'Forget Lena?', pageOf('privacy-forget')),
  person(
    'privacy-forget-failed',
    'Forget Lena? · didn’t go through',
    failedAsk(pageOf('privacy-forget')),
  ),
  person(
    'privacy-forget-sign-in',
    'Forget Lena? · sign in again first',
    stale(pageOf('privacy-forget')),
  ),
  person('privacy-forgetting', 'Lena · in the hold, with Keep', pageOf('privacy-forgetting')),
  hub('privacy-kept', 'Privacy · Lena kept after all', kept),
  hub(
    'privacy-forgotten',
    'Privacy · Lena forgotten, the copy ended, a count and no name',
    forgotten,
  ),
  hub('privacy-proof', 'Privacy · what was removed', pageOf('privacy-forgotten')),
  hub('privacy-teammate', 'Privacy · as Sam, a teammate', pageOf('privacy-teammate')),
  {
    key: 'privacy-more',
    title: 'More · with Privacy',
    surface: 'app',
    view: 'ShellMoreView',
    props: { ...more, address: 'ready', onAlerts: tap, onPrivacy: tap },
  } as Scene,
  hub('privacy-desktop', 'Privacy · computer', busy, {}, 'admin'),
  person('privacy-person-desktop', 'Lena · computer', pageOf('privacy-person'), {}, 'admin'),
  person(
    'privacy-forget-desktop',
    'Forget Lena? · a ready copy ends too · computer',
    forgetWithCopy,
    {},
    'admin',
  ),
  hub(
    'privacy-proof-desktop',
    'What was removed · computer',
    pageOf('privacy-forgotten'),
    {},
    'admin',
  ),
  find('privacy-find-desktop', 'Find the person · computer', pageOf('privacy-find'), 'admin'),
];

export const privacyFlows = [
  {
    key: 'privacy-copy',
    title: 'A copy of the workspace',
    steps: [
      { scene: 'privacy-more', caption: 'More has a row for Privacy.' },
      { scene: 'privacy-export-delete', caption: 'Nothing asked yet: one button makes a copy.' },
      { scene: 'privacy-making', caption: 'Being made; an email says when it is ready.' },
      {
        scene: 'privacy-ready',
        caption: 'Ready for a week: only Maya downloads it, and staff openings are recorded.',
      },
      { scene: 'privacy-expired', caption: 'The week is over: a new copy is one tap.' },
    ],
  },
  {
    key: 'privacy-forget',
    title: 'Someone asks to be forgotten',
    steps: [
      { scene: 'privacy-find', caption: 'Find the person, by name or address.' },
      { scene: 'privacy-person', caption: 'What Reach holds about Lena, part by part.' },
      {
        scene: 'privacy-forget',
        caption: 'The day, what stops now, and what a forget can’t reach.',
      },
      {
        scene: 'privacy-forgetting',
        caption: 'Out of People, no updates or flows; a reply still reaches her for a week.',
      },
      {
        scene: 'privacy-forgotten',
        caption: 'It ran: the ready copy ended, and a count is kept, never her name.',
      },
      { scene: 'privacy-proof', caption: 'The proof: only what it can prove.' },
    ],
  },
  {
    key: 'privacy-keep',
    title: 'Keep someone after all',
    steps: [
      { scene: 'privacy-forgetting', caption: 'In the hold, Keep Lena is one tap.' },
      { scene: 'privacy-kept', caption: 'Kept: back in People, and Requests says so.' },
    ],
  },
  {
    key: 'privacy-wrong',
    title: 'Privacy when something is wrong',
    steps: [
      { scene: 'privacy-failed', caption: 'A copy that didn’t finish changed nothing.' },
      { scene: 'privacy-sign-in', caption: 'An old sign-in asks for a new one first.' },
      {
        scene: 'privacy-forget-failed',
        caption: 'A forget that didn’t go through forgot nothing.',
      },
      { scene: 'privacy-forget-sign-in', caption: 'An old sign-in: sign in again, then forget.' },
      { scene: 'privacy-export-delete-offline', caption: 'Offline: everything waits.' },
      { scene: 'privacy-teammate', caption: 'Sam sees where things stand, and who does them.' },
    ],
  },
];
