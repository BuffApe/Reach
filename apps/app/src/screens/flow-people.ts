import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { getFlow, getFlowPeople } from 'flows-extension/contract';
import type { FlowPeopleViewProps } from './FlowPeopleView.tsx';

/**
 * Who is in a flow and who finished it (C-068): each person in it with where they are and, for one
 * waiting for a time, when the next step goes (on their clock as the server kept it); then those who
 * finished, by name, with the rest counted. Replies are not kept yet, so there is no group for them.
 */
export function useFlowPeople(id: string): Omit<FlowPeopleViewProps, 'onBack'> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const flow = useRoute(api, getFlow, { params: { id } });
  const people = useRoute(api, getFlowPeople, { params: { id } });
  const counts = flow.data?.flow.counts ?? { inIt: 0, finished: 0, held: 0, sent: 0 };
  const unnamed = t('app.people.unnamed');
  const answer = people.data;
  return {
    name: flow.data?.flow.name ?? '',
    counts: t('app.flows.counts.real', { now: counts.inIt, done: counts.finished }),
    rows: (answer?.inIt ?? []).map((p) => {
      const at = p.nextAt ? new Date(p.nextAt) : undefined;
      return {
        id: p.id,
        name: p.name || unnamed,
        where: p.held
          ? t('app.flows.person.stuck')
          : at
            ? t('app.flows.person.waiting', {
                day: new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(at),
                time: new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(at),
              })
            : t('app.flows.person.going'),
      };
    }),
    groups:
      answer && answer.finished.length > 0
        ? [
            {
              id: 'finished',
              title: t('app.flows.people.finished'),
              names: answer.finished.map((p) => p.name || unnamed),
              more:
                answer.finishedMore > 0
                  ? t('app.flows.people.more', { n: answer.finishedMore })
                  : undefined,
            },
          ]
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
