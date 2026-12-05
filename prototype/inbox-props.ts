/**
 * The Inbox's props from its slice (C-020 to C-116): a phone shows the views, a view's
 * conversations, search or a thread, one at a time; a tablet the views or a view beside the
 * thread; a computer the open view's list beside the thread, its views in the one column
 * (`railOf`). The prototype's app and the scenes both build from here, so they say the same.
 */
import type { InboxRow, InboxToastProps } from '../apps/app/src/screens/inbox-types.ts';
import type { InboxPane, InboxScreenProps } from '../apps/app/src/screens/shell-inbox-views.tsx';
import type { Size } from '../apps/app/src/screens/size.tsx';
import { mates } from './data/inbox.ts';
import type { Started } from './data/inbox-drafts.ts';
import type { KindOrNew } from './data/kinds.ts';
import { draftRowsOf, sentRowsOf } from './folder-rows.ts';
import { whenLabel } from './inbox-format.ts';
import { listOf, meOf, otherOf, search, type ViewKey } from './inbox-model.ts';
import { aboutOf, firstLine, placesOf, rowOf } from './inbox-rows.ts';
import type { Inbox, InboxToast, Signer } from './inbox-store.ts';
import { inboxKinds } from './kind-props.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { sentByProps } from './sent-by-props.ts';
import type { Screen } from './store.ts';
import { threadOf } from './thread-props.ts';
import { isAddress, type MayAs, never } from './write-model.ts';
import { writeOf } from './write-props.ts';

/** A person by first name; an address as it is. */
const shortName = (who: string) => (isAddress(who) ? who : (who.split(' ')[0] ?? who));

/** What a toast says, with the times and names in her words. */
function toastOf(t: InboxToast | null, b: Inbox, c: Common): InboxToastProps | undefined {
  if (!t) return undefined;
  switch (t.kind) {
    case 'snoozed':
      return { kind: t.kind, count: t.count, when: whenLabel(c, t.until, b.now), undo: true };
    case 'done':
    case 'handed':
      return { kind: t.kind, count: t.count, name: t.to ? mates[t.to].first : '', undo: true };
    case 'noted':
      return { kind: t.kind, name: t.mentioned ? mates[t.mentioned].first : '', undo: true };
    case 'denied':
      return { kind: t.kind, name: mates[t.holder].first };
    case 'sent':
      return { kind: t.fresh ? 'sent-new' : 'sent', name: shortName(t.to), undo: true };
    case 'scheduled':
      return { kind: t.kind, when: whenLabel(c, t.until, b.now), undo: true };
    case 'not-spam':
      return { kind: t.kind, name: shortName(t.name), count: t.count, undo: true };
    case 'saved':
    case 'trusted':
      return { kind: t.kind, name: t.name };
    case 'kept':
      return { kind: t.kind };
    default:
      return { kind: t.kind, undo: true };
  }
}

/** Search's results: the conversations that match, each with the email that matched. */
function resultsOf(b: Inbox, c: Common): InboxRow[] {
  return search(b.convs, b.searched, aboutOf(c)).map(({ conversation, message }) => ({
    ...rowOf(conversation, b, c),
    snippet: firstLine(message?.body ?? conversation.messages.at(-1)?.body ?? ''),
    mention: undefined,
    noReplySince: undefined,
  }));
}

/** A view's rows: Sent and Drafts have their own; every other view its conversations. */
function rowsOf(b: Inbox, c: Common): InboxRow[] {
  if (b.view === 'sent') return sentRowsOf(b, c);
  if (b.view === 'drafts') return draftRowsOf(b, c);
  return listOf(b.convs, b.view, meOf(b.as))
    .filter((x) => !b.kind || c.kindOf(x.with) === b.kind)
    .map((x) => rowOf(x, b, c));
}

/** What the list pane holds: search, the views (a phone or tablet's top screen) or a view's list. */
function paneOf(b: Inbox, top: boolean, on: Started, c: Common, dispatch: Dispatch): InboxPane {
  const me = meOf(b.as);
  const places = placesOf(b, c);
  const load = { load: c.load, offline: c.offline, onRetry: c.onRetry };
  const open = (id: string) => dispatch({ type: 'inbox-open', id });
  if (b.searching) {
    return {
      kind: 'search',
      props: {
        ...load,
        query: b.query,
        searched: b.searched,
        results: b.searched ? resultsOf(b, c) : [],
        open: b.open ?? undefined,
        onQuery: (text) => dispatch({ type: 'inbox-query', text }),
        onFind: () => dispatch({ type: 'inbox-find' }),
        onOpen: open,
        onBack: () => dispatch({ type: 'inbox-views' }),
      },
    };
  }
  const onPlace = (key: string) => dispatch({ type: 'inbox-view', view: key as ViewKey });
  const onSearch = () => dispatch({ type: 'inbox-search' });
  const onNew = () => dispatch({ type: 'inbox-new', on });
  if (top) {
    const empty = b.convs.length === 0;
    return { kind: 'views', props: { ...load, places, empty, onPlace, onSearch, onNew } };
  }
  const place = places.find((x) => x.key === b.view) ?? places[0];
  return {
    kind: 'list',
    props: {
      ...load,
      place: place ?? { key: b.view, group: 'views' },
      rows: rowsOf(b, c),
      open: b.open ?? undefined,
      selected: b.selected,
      handTo: me ? mates[otherOf(me)].first : undefined,
      onOpen: b.view === 'drafts' ? (id) => dispatch({ type: 'inbox-draft-open', id }) : open,
      onSelect: (ids) => dispatch({ type: 'inbox-select', ids }),
      onBulk: (action, ids) =>
        dispatch(
          action === 'not-spam'
            ? { type: 'inbox-not-spam', ids }
            : { type: 'inbox-bulk', action, ids },
        ),
      onViews: () => dispatch({ type: 'inbox-views' }),
      onNew,
      onSearch,
      // Sent and Drafts are her own mail: the kinds sort who wrote in (C-115). Sent has its own,
      // by who sent it (C-144).
      kinds:
        b.view === 'sent' || b.view === 'drafts'
          ? undefined
          : {
              options: inboxKinds(
                b.convs.map((x) => x.with),
                c,
              ),
              value: b.kind ?? undefined,
              open: b.kindMenu,
            },
      onKind: (kind) => dispatch({ type: 'inbox-kind', kind: kind as KindOrNew | null }),
      onKindMenu: (open) => dispatch({ type: 'inbox-kind-menu', open }),
      ...(b.view === 'sent' ? sentByProps(b, c, dispatch) : {}),
    },
  };
}

/** The Inbox's screen: the pane, the thread when one is open, and the toast. */
export function inboxPropsOf(
  b: Inbox,
  screen: Screen,
  size: Size,
  sign: Signer,
  c: Common,
  dispatch: Dispatch,
  mayAs: MayAs = never,
): InboxScreenProps {
  // Where she starts writing, kept on a draft ("Started on your phone").
  const on: Started = size === 'desktop' ? 'computer' : size;
  return {
    // The views are the top screen on a phone or tablet; a computer has them in its column.
    pane: paneOf(b, screen === 'inbox' && size !== 'desktop', on, c, dispatch),
    thread: screen === 'inbox-thread' ? threadOf(b, sign, c, dispatch, on, mayAs) : undefined,
    write: screen === 'inbox-new' ? writeOf(b, sign, c, dispatch, mayAs) : undefined,
    toast: toastOf(b.toast, b, c),
    onUndo: () => dispatch({ type: 'inbox-undo' }),
    onToastGone: () => dispatch({ type: 'inbox-toast-gone' }),
  };
}
