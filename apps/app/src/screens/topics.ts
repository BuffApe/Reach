import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { addTopic, getTopics, restoreTopic } from 'contacts-extension/contract';
import { useState } from 'react';
import { failedOf } from './failed.tsx';
import type { Load } from './PageFrame.tsx';
import type { TopicAddViewProps } from './TopicAddView.tsx';
import type { TopicsViewProps } from './TopicsView.tsx';
import { topicLabel } from './topic-words.ts';

/** One topic as the list reads it. */
export type Listed = RouteOutput<typeof getTopics>['topics'][number];

/** The loading and error states of what a screen reads: `pending` is still waiting, `failed` went wrong. */
export const loadOf = (pending: boolean, failed: boolean): Load =>
  pending ? 'loading' : failed ? 'error' : 'ready';

/**
 * Topics (C-059): her topics and how many agreed to each by email, or that nobody has answered yet
 * (where counts come from is said once, under the list). A topic she just removed is named by the
 * screen's address, and brought back from here.
 */
export function useTopics(
  removed: { key: string; name: string } | undefined,
  onRestored: () => void,
): Pick<
  TopicsViewProps,
  'rows' | 'removed' | 'load' | 'failed' | 'onFailedDismiss' | 'onRetry' | 'onRestore'
> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const read = useRoute(api, getTopics, {});
  const restore = useAction(api, restoreTopic);
  const n = (value: number) => new Intl.NumberFormat(locale).format(value);
  return {
    rows: (read.data?.topics ?? []).map((topic) => ({
      id: topic.key,
      label: topicLabel(t, topic),
      agreed: n(topic.agreed),
      none: topic.from === 'none',
    })),
    removed: removed?.name,
    load: loadOf(read.isPending, read.isError),
    // Undo that didn't go through is said over the list, which stays as it was.
    failed: failedOf(t, restore.error),
    onFailedDismiss: () => restore.reset(),
    onRetry: () => void read.refetch(),
    onRestore: () => {
      if (!removed || restore.isPending) return;
      restore.mutate({ params: { key: removed.key }, body: {} }, { onSuccess: onRestored });
    },
  };
}

/**
 * Add a topic (C-059): a name in her words and one line for her people. Nobody is added to it. A name
 * she already has is said before she saves; once saved, the topic opens.
 */
export function useAddTopic(
  onAdded: (key: string) => void,
): Pick<
  TopicAddViewProps,
  'name' | 'about' | 'taken' | 'load' | 'onRetry' | 'onName' | 'onAbout' | 'onSave'
> {
  const { api } = useShell();
  const [name, setName] = useState('');
  const [about, setAbout] = useState('');
  const read = useRoute(api, getTopics, {});
  const add = useAction(api, addTopic);
  const wanted = name.trim().toLowerCase();
  const taken =
    wanted !== '' &&
    (read.data?.topics ?? []).some((topic) => topic.name?.toLowerCase() === wanted);
  return {
    name,
    about,
    taken,
    load: loadOf(add.isPending, add.isError),
    onRetry: () => add.reset(),
    onName: setName,
    onAbout: setAbout,
    onSave: () => {
      if (wanted === '' || taken || add.isPending) return;
      add.mutate(
        { body: { name: name.trim(), about: about.trim() } },
        { onSuccess: (answer) => onAdded(answer.topic.key) },
      );
    },
  };
}
