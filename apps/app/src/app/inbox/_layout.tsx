import { router, useGlobalSearchParams, usePathname } from 'expo-router';
import { useState } from 'react';
import { useInboxPlaces } from '../../screens/inbox-data.ts';
import { useInboxList, useInboxSearch } from '../../screens/inbox-list.ts';
import {
  folderAt,
  inboxPath,
  isNew,
  isSearch,
  PLACES,
  threadAt,
  threadPath,
} from '../../screens/inbox-paths.ts';
import { useInboxThread } from '../../screens/inbox-thread.ts';
import { useInboxWrite } from '../../screens/inbox-write.ts';
import { type InboxPane, InboxScreenView } from '../../screens/shell-inbox-views.tsx';
import { useSize } from '../../screens/size.tsx';
import { fromKept } from '../../screens/write-work.ts';

/**
 * The Inbox (C-020): the places, a place's conversations, search, one conversation and the new
 * email (C-111), all in one layout so what she typed and what she chose stay while she moves
 * between them. On a phone one screen at a time (a conversation, or the new email, fills it); on a
 * tablet the list beside the thread; on a computer the places are in the rail, and from 1440 px the
 * person sits beside the thread. The screens under it only name where she is.
 */
export default function InboxLayout() {
  const pathname = usePathname();
  const { view } = useGlobalSearchParams<{ view?: string }>();
  const size = useSize();
  const id = threadAt(pathname);
  const searching = isSearch(pathname);
  const key = folderAt(pathname) ?? (view && view !== PLACES ? view : 'for-me');
  const data = useInboxPlaces();
  const list = useInboxList(key);
  const [query, onQuery] = useState('');
  const [searched, setSearched] = useState('');
  const found = useInboxSearch(searched);

  const toList = () => router.replace(inboxPath(key));
  const goBack = () => (router.canGoBack() ? router.back() : toList());
  const write = useInboxWrite(isNew(pathname), data.me, {
    open: () => router.push('/inbox/new'),
    close: goBack,
  });
  const thread = useInboxThread(
    id,
    size === 'phone' ? goBack : toList,
    (updateId) => router.push(`/flows/send/${updateId}/results`),
    {
      onForward: (work, forwarding) => write.start(work, { forwarding }),
      onOpen: (open) => router.push(threadPath(open, key)),
      onTeach: () => router.push('/more/brain'),
      // "See the dial": More › The AI, with that kind's dial open.
      onDial: (kind) => router.push({ pathname: '/more/ai', params: { open: kind } }),
    },
  );
  const onSearch = () => router.push('/inbox/search');
  const onNew = () => router.push('/inbox/new');
  // A draft opens in the composer, a sent email on its conversation, anything else is a conversation.
  const onOpen = (open: string) => {
    const draft = key === 'drafts' ? list.drafts.find((d) => d.id === open) : undefined;
    if (draft) return write.start(fromKept(draft));
    router.push(threadPath(list.threadOf(open) ?? open, key));
  };

  // Drafts and Sent are folders with a screen of their own: a phone shows them, not the places.
  const folder = key === 'drafts' || key === 'sent';
  const showViews = view === PLACES || (size === 'phone' && !view && !folder);
  const pane: InboxPane = searching
    ? {
        kind: 'search',
        props: {
          query,
          searched,
          results: found.results,
          open: id || undefined,
          load: found.load,
          onRetry: found.onRetry,
          onQuery,
          onFind: () => setSearched(query),
          onOpen,
          onBack: goBack,
        },
      }
    : showViews
      ? {
          kind: 'views',
          props: {
            places: data.places,
            empty: data.empty,
            load: data.load,
            onRetry: data.onRetry,
            onPlace: (place) => router.push(inboxPath(place)),
            onSearch,
            onNew,
          },
        }
      : {
          kind: 'list',
          props: {
            place: data.places.find((p) => p.key === key) ?? { key, group: 'views' },
            rows: list.rows,
            open: id || undefined,
            selected: list.selected,
            handTo: list.handTo,
            load: list.load,
            onRetry: list.onRetry,
            onOpen,
            onSelect: list.onSelect,
            onBulk: list.onBulk,
            onViews: () => router.navigate(size === 'phone' ? '/inbox' : inboxPath(PLACES)),
            onNew,
            onSearch,
            kinds: list.kinds,
            onKind: list.onKind,
            onKindMenu: list.onKindMenu,
          },
        };
  // Whichever just said something is heard: what she wrote, then the thread, then the list.
  const own = write.toast ?? thread.toast ?? list.toast;
  return (
    <InboxScreenView
      pane={pane}
      thread={thread.view}
      write={write.view}
      toast={own}
      onUndo={write.toast ? write.onUndo : thread.toast ? thread.onUndo : list.onUndo}
      onToastGone={() => {
        write.onToastGone();
        thread.onToastGone();
        list.onToastGone();
      }}
    />
  );
}
