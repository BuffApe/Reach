/**
 * Sent's filter (C-144) on the list, as the Inbox's Kind filter is drawn: "Sent by" her team or
 * her product, offered once Sent holds both; and, as its menu's last row, opening Sent that way
 * each time.
 */
import type { InboxListViewProps } from '../apps/app/src/screens/InboxListView.tsx';
import { fromProduct, listOf, meOf } from './inbox-model.ts';
import type { Inbox } from './inbox-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { SENT_BY, type SentKind } from './sent-by.ts';

type SentProps = Pick<InboxListViewProps, 'kinds' | 'onKind'>;

export function sentByProps(b: Inbox, c: Common, dispatch: Dispatch): SentProps {
  const { t } = c;
  const sent = listOf(b.convs, 'sent', meOf(b.as));
  // Only her team's mail, or only her product's: nothing to choose between.
  if (!sent.some(fromProduct) || sent.every(fromProduct)) return { kinds: undefined };
  const { show, opensOn } = b.sentBy;
  const label = (by: SentKind | null) =>
    by ? t(`app.inbox.sent.by.${by}`) : t('app.inbox.sent.by.any');
  return {
    kinds: {
      options: SENT_BY.map((id) => ({ id, label: label(id) })),
      value: show ?? undefined,
      open: b.kindMenu,
      words: {
        label: t('app.inbox.sent.by'),
        any: label(null),
        emptyTitle: t('app.inbox.sent.by.emptyTitle'),
        emptyBody: t('app.inbox.sent.by.emptyBody', { by: label(show) }),
      },
      // Showing all of it, as it opens: nothing to keep.
      keep:
        show === null && opensOn === null
          ? undefined
          : {
              label: t('app.inbox.sent.opens.make'),
              kept: show === opensOn,
              onPress: () => dispatch({ type: 'inbox-sent-default' }),
            },
    },
    onKind: (by) => dispatch({ type: 'inbox-sent-by', by: by as SentKind | null }),
  };
}
