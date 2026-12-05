/**
 * Sent by whom (C-144): Sent holds everything her team and her product sent. She shows only her
 * team's or only her product's ("Sent by", offered once Sent holds both), and the menu's last row,
 * "Open Sent like this each time", makes what it shows the way her Sent opens: hers alone, kept by
 * `conversations` for each member.
 */
import { useShell } from '@buffcore/app-shell';
import { useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { useState } from 'react';
import {
  getSentView,
  SENT_KINDS,
  type SentKind,
  setSentView,
} from '../../../../packages/conversations/src/sent-view-contract.ts';
import type { InboxKindFilter } from './InboxKinds.tsx';
import type { InboxRow } from './inbox-types.ts';

/** Who sent a row in Sent: her product (its template's name is on it), else her team. */
export const sentKindOf = (row: InboxRow): SentKind => (row.product ? 'product' : 'team');

/** What Sent shows now: what she picked while it is open, else how it opens. */
interface Shown {
  /** `undefined` until she picks, so Sent shows how it opens. */
  show?: SentKind | null;
  open: boolean;
}

/**
 * Sent's filter while Sent is open (`on`): its rows as she shows them, the "Sent by" chip and menu,
 * and keeping the choice as how Sent opens. Each time Sent opens again it shows how it opens.
 */
export function useSentBy(on: boolean, rows: readonly InboxRow[]) {
  const t = useT();
  const { api } = useShell();
  const view = useRoute(api, getSentView, {}, { enabled: on });
  const keep = useAction(api, setSentView, [getSentView.path]);
  const [kept, setKept] = useState<SentKind | null | undefined>();
  const [shown, setShown] = useState<Shown>({ open: false });
  const [wasOn, setWasOn] = useState(on);
  // Sent opened again: it shows how it opens, not what she picked last time.
  if (wasOn !== on) {
    setWasOn(on);
    if (on) setShown({ open: false });
  }
  const opensOn = kept !== undefined ? kept : (view.data?.opensOn ?? null);
  const show = shown.show !== undefined ? shown.show : opensOn;
  const both = rows.some((r) => sentKindOf(r) === 'product') && rows.some((r) => !r.product);
  const label = (by: SentKind | null) =>
    by ? t(`app.inbox.sent.by.${by}`) : t('app.inbox.sent.by.any');
  const filter: InboxKindFilter | undefined =
    on && both
      ? {
          options: SENT_KINDS.map((id) => ({ id, label: label(id) })),
          value: show ?? undefined,
          open: shown.open,
          words: {
            label: t('app.inbox.sent.by'),
            any: label(null),
            emptyTitle: t('app.inbox.sent.by.emptyTitle'),
            emptyBody: t('app.inbox.sent.by.emptyBody', { by: label(show) }),
          },
          // Showing all of it, as it opens: nothing to keep.
          ...(show === null && opensOn === null
            ? {}
            : {
                keep: {
                  label: t('app.inbox.sent.opens.make'),
                  kept: show === opensOn,
                  onPress: () => {
                    // Checked, Sent opens on what it shows; unchecked, on everything.
                    const next = opensOn === show ? null : show;
                    // What it shows stays as it is: only how Sent opens changes.
                    setShown((now) => ({ ...now, show }));
                    setKept(next);
                    // Not kept: the check goes back to how Sent opens on the server.
                    keep.mutateAsync({ body: { opensOn: next } }).catch(() => setKept(undefined));
                  },
                },
              }),
        }
      : undefined;
  return {
    rows: on && both && show ? rows.filter((r) => sentKindOf(r) === show) : rows,
    filter,
    onKind: (by: string | null) =>
      setShown({ show: SENT_KINDS.find((id) => id === by) ?? null, open: false }),
    // A choice closes its menu in the same breath, so this builds on the latest state.
    onKindMenu: (open: boolean) => setShown((now) => ({ ...now, open })),
  };
}
