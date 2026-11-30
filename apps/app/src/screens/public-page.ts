import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { confirmLink, getLink, saveLink, stopLink, undoLink } from 'contacts-extension/links';
import { useEffect, useRef, useState } from 'react';
import type { ConfirmedViewProps } from './ConfirmedView.tsx';
import type { PreferencesStatus, PreferencesViewProps } from './PreferencesView.tsx';
import { topicLabel } from './topic-words.ts';

/** A person's page as `contacts` answers it for their link. */
export type LinkPage = RouteOutput<typeof getLink>;
type Topic = LinkPage['topics'][number];

/** What the page shows when there is nothing of the person's to show yet: on its way, failed, or no such link. */
export type PublicState = 'loading' | 'error' | 'unknown';

/** The business's name on the page, or the product's own when a link names none. */
const named = (t: T, page: LinkPage) => page.business || t('app.public.fallbackName');

/** The line a person reads about a topic: hers, or the default for a starter. */
const aboutOf = (t: T, topic: Topic) =>
  topic.about ?? (topic.starter ? t(`app.topics.about.${topic.key}`) : '');

/** Which state the page is in before there is a person's page to show. */
function stateOf(page: LinkPage | undefined, failed: boolean): PublicState | null {
  if (page?.state === 'unknown') return 'unknown';
  if (page) return null;
  return failed ? 'error' : 'loading';
}

/** What the screen is: a state with nothing of the person's, or their page as the view takes it. */
export type PreferencesPage =
  | { kind: PublicState; onRetry: () => void }
  | { kind: 'page'; view: PreferencesViewProps };

/**
 * The page a business's own person opens from an email (`/u/[token]`, C-064): their topics as they
 * stand, a choice at a time until they save, and one tap to stop everything. Every answer from
 * `contacts` is the page as it stands now, so what they see is what the next send will read.
 */
export function usePreferences(token: string): PreferencesPage {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const read = useRoute(api, getLink, { params: { token } });
  const save = useAction(api, saveLink);
  const stop = useAction(api, stopLink);
  const undo = useAction(api, undoLink);
  // The answer to the last thing they did, and the topics they have switched since it, not yet saved.
  const [answer, setAnswer] = useState<LinkPage | null>(null);
  const [chosen, setChosen] = useState<ReadonlySet<string> | null>(null);
  const [saved, setSaved] = useState(false);
  const page = answer ?? read.data;
  const failed = read.isError || save.isError || stop.isError || undo.isError;
  const state = stateOf(page, failed);
  const onRetry = () => {
    for (const each of [save, stop, undo]) each.reset();
    void read.refetch();
  };
  if (state || !page) return { kind: state ?? 'loading', onRetry };

  const on = chosen ?? new Set(page.topics.filter((topic) => topic.on).map((topic) => topic.key));
  const arrived = (next: LinkPage, kept: boolean) => {
    setAnswer(next);
    setChosen(null);
    setSaved(kept);
  };
  const status: PreferencesStatus =
    page.state === 'expired'
      ? 'expired'
      : page.state === 'stopped'
        ? 'unsubscribed'
        : saved
          ? 'saved'
          : 'choosing';
  return {
    kind: 'page',
    view: {
      business: named(t, page),
      email: page.email,
      status,
      days: new Intl.NumberFormat(locale).format(page.days),
      topics: page.topics.map((topic) => ({
        id: topic.key,
        label: topicLabel(t, topic),
        about: aboutOf(t, topic),
        on: on.has(topic.key),
      })),
      onToggle: (key) => {
        const next = new Set(on);
        if (!next.delete(key)) next.add(key);
        setChosen(next);
        setSaved(false);
      },
      onSave: () =>
        save.mutate(
          { params: { token }, body: { on: [...on] } },
          { onSuccess: (next) => arrived(next, next.state === 'open') },
        ),
      onAll: () =>
        stop.mutate({ params: { token }, body: {} }, { onSuccess: (next) => arrived(next, false) }),
      onUndo: () =>
        undo.mutate({ params: { token }, body: {} }, { onSuccess: (next) => arrived(next, false) }),
    },
  };
}

/** What the confirmation screen is: a state with nothing yet, or the view of what they confirmed. */
export type ConfirmedPage =
  | { kind: PublicState; onRetry: () => void }
  | { kind: 'page'; view: ConfirmedViewProps };

/**
 * "You're confirmed" (`/confirmed/[token]`, C-064): the page itself asks `contacts` to confirm, once,
 * because a mail reader that only opens the link must not write anyone's yes. A link that is out of
 * date, or whose person asked us to stop, goes to the page that says so (`onPreferences`).
 */
export function useConfirmed(token: string, onPreferences: () => void): ConfirmedPage {
  const t = useT();
  const { api } = useShell();
  const confirm = useAction(api, confirmLink);
  const [page, setPage] = useState<LinkPage | null>(null);
  const asked = useRef(false);
  const ask = () => {
    confirm.mutate(
      { params: { token }, body: {} },
      {
        onSuccess: (next) => {
          if (next.state === 'expired' || next.state === 'stopped') onPreferences();
          else setPage(next);
        },
      },
    );
  };
  // Once per page, even if the screen draws twice.
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    ask();
  });
  const onRetry = () => {
    confirm.reset();
    ask();
  };
  const state = stateOf(page ?? undefined, confirm.isError);
  if (state || !page) return { kind: state ?? 'loading', onRetry };
  const said = page.topics.filter((topic) => page.confirms.includes(topic.key));
  const now = said.filter((topic) => topic.on);
  return {
    kind: 'page',
    view: {
      business: named(t, page),
      topics: (now.length > 0 ? now : said).map((topic) => topicLabel(t, topic)),
      onChoose: onPreferences,
    },
  };
}
