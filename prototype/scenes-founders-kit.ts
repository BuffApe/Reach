// The founders' playbook scenes (C-035 to C-037), each made from one of their named states: the
// state is played through the store, and its props are built as the prototype's app builds them
// (the frame's, then the waitlist's and the nudges' own), in English, so a scene and the app say
// the same. A scene may add what only a scene shows (a load state, a frame).
import type { PlaybookListProps } from '../apps/app/src/screens/PlaybookList.tsx';
import type {
  PlaybookNeed,
  PlaybookStatus,
  PlaybookViewProps,
} from '../apps/app/src/screens/PlaybookView.tsx';
import { betaOf } from './beta-joins.ts';
import { perEmail } from './data/facts.ts';
import { OFFERS_ASKABLE, type PlaybookRec } from './data/playbooks.ts';
import { playbookById } from './data/playbooks-own.ts';
import { inItNow } from './flow-now.ts';
import { playbookStops, readWaits } from './flows-timing-steps.ts';
import { nudgeOf } from './nudges-props.ts';
import { onceProps } from './once-props.ts';
import { needsOf, reachOf } from './playbooks-flow.ts';
import { flowIdOf, type Playbooks, stepsOf } from './playbooks-store.ts';
import { one, type Scene, tap, type ViewName } from './scene-kit.ts';
import { commonFor } from './scenes-inbox-kit.ts';
import { detail } from './scenes-playbooks-parts.ts';
import { listPropsOf } from './scenes-starters-props.ts';
import type { Common } from './screen-common.ts';
import { seed } from './seeds.ts';
import type { FounderState } from './seeds-founders.ts';
import type { Page } from './store.ts';
import { waitlistPageProps } from './waitlist-page-props.ts';
import { waitlistOf, waitlistRow } from './waitlist-props.ts';

export type Frame = 'phone' | 'desktop';
type Net = 'offline' | 'slow';

/** What the tab bar or side rail around a section needs, from the page. */
const shellOf = (page: Page, net?: Net) => ({
  balance: commonFor(net).money(page.balance),
  workspace: { name: 'Lumen Notes' },
  onSelect: tap,
});

/** Where a playbook stands, as `statusOf` in `playbooks-screens.tsx` says it. */
function statusOf(s: Playbooks, p: PlaybookRec): PlaybookStatus {
  if (p.starter) return 'starter';
  if (p.later) return 'later';
  return s.on[p.id] ?? (needsOf(p, stepsOf(s)) ? 'cannot' : 'ready');
}

/** What her picks are missing, as the app says it: a month off needs a yes to offers (PLAY-06). */
const needOf = (s: Playbooks, p: PlaybookRec, c: Common): PlaybookNeed | undefined =>
  needsOf(p, stepsOf(s))
    ? {
        title: c.t('app.playbook.need.consent.title'),
        body: c.t('app.playbook.need.consent.body', { count: c.fmt(OFFERS_ASKABLE) }),
        action: c.t('app.playbook.need.consent.action'),
        onAction: tap,
      }
    : undefined;

/** The desk's list beside the open one, with the waitlist's row saying how many confirmed. */
export function listFor(page: Page, net?: Net): PlaybookListProps {
  const c = commonFor(net);
  const list = listPropsOf(page, c);
  const row = (r: PlaybookListProps['running'][number]) => {
    const p = playbookById(r.id);
    return p ? { ...r, ...waitlistRow(page, p, c) } : r;
  };
  return { ...list, running: list.running.map(row), ready: list.ready.map(row) };
}

/** The frame's props for the open playbook, as `PlaybookScreen` builds them, then its own part. */
export function frameProps(page: Page, frame: Frame = 'phone', net?: Net): PlaybookViewProps {
  const c = commonFor(net);
  const s = page.reaches.playbooks;
  const p = playbookById(s.open) ?? playbookById('waitlist');
  if (!p) throw new Error('no playbook');
  const status = statusOf(s, p);
  const flow = page.reaches.flows.list.find((f) => f.id === flowIdOf(p.id));
  const on = status === 'on' || status === 'off';
  const steps = stepsOf(s);
  const reach = reachOf(p, steps);
  return {
    ...detail(p),
    ...shellOf(page, net),
    status,
    steps: readWaits(p.id, steps, c),
    // Who it reaches by her pick, as the app's line says it.
    summary: [
      reach.short,
      c.t('app.playbook.short.email', { rate: perEmail(c.locale) }),
      c.t('app.playbook.short.checks'),
    ].join(' · '),
    who: reach.who,
    need: needOf(s, p, c),
    cost: `${c.t('app.playbook.costBody', { rate: perEmail('en-US'), balance: c.money(page.balance) })}${status === 'ready' ? ` ${c.t('app.playbook.looking')}` : ''}`,
    next: s.justOn ? c.t('app.playbook.nextBody') : undefined,
    offNote: flow ? c.t('app.flows.offNote', { now: inItNow(flow) }) : undefined,
    numbers:
      on && flow
        ? {
            line: c.t('app.playbook.numbers.none'),
            spent: c.t('app.playbook.numbers.free'),
          }
        : undefined,
    edited: Boolean(s.steps[p.id]),
    editing: s.editing || undefined,
    editValue: s.editValue,
    editBody: s.editBody,
    offline: net === 'offline',
    list: frame === 'phone' ? undefined : listFor(page, net),
    ...waitlistOf(page, p, c, tap),
    ...nudgeOf(page, p, c, tap),
    ...betaOf(page, p, c, tap),
    ...playbookStops(page, p.id, tap),
  } as PlaybookViewProps;
}

const framed = (s: Scene, frame: Frame): Scene =>
  frame === 'phone' ? s : ({ ...s, frame } as Scene);

/** A playbook page from a named state. */
export function frameScene(
  key: string,
  title: string,
  state: FounderState,
  o: { frame?: Frame; net?: Net; extra?: Record<string, unknown> } = {},
): Scene {
  const page = seed(state);
  const props = { ...frameProps(page, o.frame, o.net), ...o.extra };
  return framed(
    one(key, title, 'ShellPlaybookView', props as Record<string, unknown>),
    o.frame ?? 'phone',
  );
}

/** An update sent once, from a named state. */
export function onceScene(
  key: string,
  title: string,
  state: FounderState,
  o: { frame?: Frame; net?: Net; extra?: Record<string, unknown> } = {},
): Scene {
  const page = seed(state);
  const props = onceProps(page, tap, commonFor(o.net), listFor(page, o.net));
  if (!props) throw new Error(`no update for ${state}`);
  const all = {
    ...props,
    ...shellOf(page, o.net),
    offline: o.net === 'offline',
    list: o.frame === 'desktop' ? props.list : undefined,
    ...o.extra,
  };
  return framed(
    one(key, title, 'ShellOnceView', all as Record<string, unknown>),
    o.frame ?? 'phone',
  );
}

/** The waitlist page as a visitor sees it, from a named state. */
export function pageScene(
  key: string,
  title: string,
  state: FounderState,
  o: { frame?: Frame; net?: Net; extra?: Record<string, unknown> } = {},
): Scene {
  const page = seed(state);
  const props = {
    ...waitlistPageProps(page, tap, commonFor(o.net)),
    offline: o.net === 'offline',
    ...o.extra,
  };
  return framed(one(key, title, 'WaitlistPageView' as ViewName, props), o.frame ?? 'phone');
}
