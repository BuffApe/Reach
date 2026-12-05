import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { formatDate, type T } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { getFlow, getFlowPeople } from 'flows-extension/contract';
import type { FlowPeopleGroup, FlowPeopleViewProps, FlowPersonRow } from './FlowPeopleView.tsx';
import { countsWords } from './flow-stops.ts';
import { TIME_OF_DAY } from './flow-timing.ts';

type People = RouteOutput<typeof getFlowPeople>;

/** How many names a group shows before "and 3 more", which a tap opens by name. */
const SHOWN = 3;

/** A group's first names, and the rest behind "and N more", each name with why and when. */
function group(
  t: T,
  base: { id: string; title: string },
  names: readonly string[],
  extra: { notes?: readonly string[]; times?: readonly string[]; more?: number } = {},
): FlowPeopleGroup {
  const hidden = Math.max(0, names.length - SHOWN) + (extra.more ?? 0);
  return {
    ...base,
    names: names.slice(0, SHOWN),
    rest: names.slice(SHOWN),
    ...(extra.notes ? { notes: extra.notes } : {}),
    ...(extra.times ? { times: extra.times } : {}),
    more: hidden > 0 ? t('app.flows.people.more', { n: hidden }) : undefined,
  };
}

/** Why a stop rule took them out, in a word or two (C-138): "Paid", "Unsubscribed", "Did setup_done". */
function whyOf(t: T, x: People['stopped'][number]): string {
  if (x.why === 'unsubscribed') return t('app.flows.why.unsubscribed');
  if (x.event === 'order_paid') return t('app.flows.why.paid');
  return t('app.flows.why.did', { event: x.event ?? '' });
}

/**
 * Someone in it: held (for the value its email waits for, on one line, C-144), on their way, or what
 * comes next and when, on their own clock.
 */
function rowOf(t: T, locale: string, p: People['inIt'][number], unnamed: string): FlowPersonRow {
  const name = p.name || unnamed;
  if (p.held && p.heldFor) {
    return { id: p.id, name, where: t('app.flows.person.held', { name: p.heldFor }) };
  }
  if (p.held) return { id: p.id, name, where: t('app.flows.person.stuck') };
  if (!p.nextAt) return { id: p.id, name, where: t('app.flows.person.going') };
  const zone = p.zone ? { timeZone: p.zone } : {};
  const at = new Date(p.nextAt);
  const day = new Intl.DateTimeFormat(locale, { weekday: 'long', ...zone }).format(at);
  const time = new Intl.DateTimeFormat(locale, { ...TIME_OF_DAY, ...zone }).format(at);
  return {
    id: p.id,
    name,
    where: t('app.flows.person.next'),
    at: t('app.inbox.dayAt', { day, time }),
  };
}

/**
 * Who is in a flow (C-068): each person in it with what comes next and when, in their own time; then
 * who finished, who replied and who it stopped for early and why (C-138), each with when, the first
 * few by name and the rest behind a count.
 */
export function useFlowPeople(id: string): Omit<FlowPeopleViewProps, 'onBack'> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const flow = useRoute(api, getFlow, { params: { id } });
  const people = useRoute(api, getFlowPeople, { params: { id } });
  const counts = flow.data?.flow.counts;
  const unnamed = t('app.people.unnamed');
  const a = people.data;
  const named = (xs: readonly { name: string }[]) => xs.map((x) => x.name || unnamed);
  const day = (at: string) => formatDate(locale, at, { month: 'short', day: 'numeric' });
  return {
    name: flow.data?.flow.name ?? '',
    counts: counts ? countsWords(t, counts) : '',
    rows: (a?.inIt ?? []).map((p) => rowOf(t, locale, p, unnamed)),
    groups: a
      ? [
          group(t, { id: 'finished', title: t('app.flows.people.finished') }, named(a.finished), {
            more: a.finishedMore,
          }),
          group(t, { id: 'replied', title: t('app.flows.people.replied') }, named(a.replied), {
            times: a.replied.map((x) => day(x.at)),
          }),
          group(t, { id: 'left', title: t('app.flows.people.stopped') }, named(a.stopped), {
            notes: a.stopped.map((x) => whyOf(t, x)),
            times: a.stopped.map((x) => day(x.at)),
          }),
        ].filter((g) => g.names.length > 0)
      : [],
    load:
      flow.isPending || people.isPending
        ? 'loading'
        : flow.isError || people.isError
          ? 'error'
          : 'ready',
    onRetry: () => {
      void flow.refetch();
      void people.refetch();
    },
  };
}
