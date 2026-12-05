/**
 * Who is in a flow (C-068), and who it stopped for and why (C-138), as the view takes it. Every
 * count on the line under the title opens its names here (`flow-tally.ts`).
 */
import type { FlowPeopleViewProps } from '../apps/app/src/screens/FlowPeopleView.tsx';
import { clockWords } from '../apps/app/src/screens/flow-timing.ts';
import type { FlowPerson } from './data/flow-types.ts';
import { openFlow, type Props } from './flow-props.ts';
import { countsOf, leftOn, tallyOf, whyOf } from './flow-tally.ts';
import type { Common } from './screen-common.ts';

/** A group's first three names, and the rest behind "and 3 more", which a tap opens by name. */
function named(c: Common, all: readonly string[]) {
  return {
    names: all.slice(0, 3),
    more: all.length > 3 ? c.t('app.flows.people.more', { n: c.fmt(all.length - 3) }) : undefined,
    rest: all.slice(3),
  };
}

/** Someone waiting: what comes next, short, and when at the row's end ("Monday, 9:00 AM"). */
function rowOf(x: FlowPerson, name: string, c: Common) {
  if (x.state !== 'waiting') {
    return { id: x.id, name: x.name, where: c.t(`app.flows.person.${x.state}`, { name }) };
  }
  if (!x.at) return { id: x.id, name: x.name, where: c.t('app.flows.person.going') };
  const at = new Date(x.at);
  const day = new Intl.DateTimeFormat(c.locale, { weekday: 'long' }).format(at);
  const time = clockWords(c.locale, x.at.slice(11, 16));
  return {
    id: x.id,
    name: x.name,
    where: c.t('app.flows.person.next'),
    at: c.t('app.inbox.dayAt', { day, time }),
  };
}

/**
 * Where someone is and what happens next (in their time), then who finished, who replied and who it
 * stopped for, each with why in a word and when at the row's end (C-138): the screen and the
 * scenes both read this.
 */
export function flowPeopleProps({ page, c }: Props): FlowPeopleViewProps | undefined {
  const f = openFlow(page);
  if (!f) return undefined;
  const n = tallyOf(f);
  const { t } = c;
  return {
    name: f.name,
    counts: countsOf(f, c),
    rows: f.people
      .filter((x) => x.state === 'waiting' || x.state === 'held')
      .map((x) => rowOf(x, f.holdVar ?? '', c)),
    groups: [
      { id: 'finished', title: t('app.flows.people.finished'), ...named(c, n.finished) },
      {
        id: 'replied',
        title: t('app.flows.people.replied'),
        ...named(c, [...n.replied.map((x) => x.name), ...n.repliedRest]),
        times: n.replied.map((x) => (x.state === 'left' ? leftOn(x, c) : '')),
      },
      {
        id: 'left',
        title: t('app.flows.people.stopped'),
        ...named(
          c,
          n.stopped.map((x) => x.name),
        ),
        notes: n.stopped.map((x) => whyOf(x, c)),
        times: n.stopped.map((x) => leftOn(x, c)),
      },
    ].filter((g) => g.names.length > 0),
    load: c.load,
    offline: c.offline,
    onBack: c.go('flow'),
    onRetry: c.onRetry,
  };
}
