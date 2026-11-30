import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { getTopics } from 'contacts-extension/contract';
import {
  changeUpdate,
  getUpdate,
  getUpdatePeople,
  listUpdates,
} from 'flows-extension/update-contract';
import { type ConsentFact, heardWords } from './consent-words.ts';
import { topicLabel } from './topic-words.ts';
import { loadOf } from './topics.ts';
import type { UpdatePeopleViewProps } from './UpdatePeopleView.tsx';

/** Where the list leads: back to the draft, to one person, and to asking people who have not agreed. */
export interface UpdatePeopleGo {
  onBack: () => void;
  onPerson: (id: string) => void;
  onAsk: () => void;
}

/** How many are named on the first screen; the rest are behind "and N more". */
const SHOWN = 5;

/**
 * The people behind the count on an update's draft (C-013): the people who fit its filter and agreed to its
 * topic, by name with where each yes came from. She can pick another topic here, and who gets it follows.
 */
export function useUpdatePeople(id: string, go: UpdatePeopleGo): UpdatePeopleViewProps {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const people = useRoute(api, getUpdatePeople, { params: { id } });
  const read = useRoute(api, getUpdate, { params: { id } });
  const topics = useRoute(api, getTopics, {});
  const change = useAction(api, changeUpdate, [
    getUpdate.path,
    getUpdatePeople.path,
    listUpdates.path,
  ]);

  const agreed = people.data?.agreed ?? 0;
  const named = (people.data?.people ?? []).map((one) => ({
    id: one.id,
    name: one.name,
    // Where we heard their yes, in the same words as their own page.
    note: one.heard
      ? heardWords(t, locale, { state: 'agreed', ...one.heard } as ConsentFact)
      : t('app.consent.unknown'),
  }));
  const more = agreed - Math.min(agreed, SHOWN);
  const tagged = Boolean(read.data?.audience.filter.tag);
  const choices = (topics.data?.topics ?? []).map((one) => ({
    id: one.key,
    label: topicLabel(t, one),
  }));

  return {
    title: t('app.people.title.recipients'),
    intro: t(tagged ? 'app.people.intro.recipients' : 'app.people.intro.recipientsAll'),
    people: named.slice(0, SHOWN),
    ...(more > 0
      ? { more: t('app.people.more', { n: new Intl.NumberFormat(locale).format(more) }) }
      : {}),
    rest: named.slice(SHOWN),
    ...(agreed === 0 && !people.isPending
      ? { cta: { label: t('app.card.tooMany.ask'), onPress: go.onAsk } }
      : {}),
    ...(choices.length > 0
      ? {
          topics: {
            options: choices,
            selected: people.data?.topic ?? '',
            onSelect: (topic: string) => {
              if (!change.isPending) change.mutate({ params: { id }, body: { topic } });
            },
          },
        }
      : {}),
    load: loadOf(people.isPending, people.isError || read.isError || change.isError),
    onBack: go.onBack,
    onRetry: () => {
      change.reset();
      void people.refetch();
      void read.refetch();
    },
    onPerson: go.onPerson,
  };
}
