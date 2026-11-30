import { useT } from '@buffcore/i18n/react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ListDetail } from '../../../../design/components/ListDetail.tsx';
import { ToastHost } from '../../../../design/components/Toast.tsx';
import type { InboxToastProps } from './inbox-types.ts';
import { useSize, useWidth } from './size.tsx';

/**
 * From this width of the app (measured, not the window's) the person sits beside the thread: look
 * C's computer, 1440 px. From 1200 to 1439 the desk is views, list and thread (SYS-14).
 */
export const PERSON_FROM = 1440;

export interface InboxToastsProps {
  toast?: InboxToastProps;
  onUndo: () => void;
  onToastGone: () => void;
}

/** What just happened, at the bottom, with Undo while it can be taken back (C-045, C-021). */
export function InboxToasts(p: InboxToastsProps & { aboveTabs?: boolean; offset?: number }) {
  const t = useT();
  const size = useSize();
  const x = p.toast;
  const toasts = x
    ? [
        {
          id: `inbox-${x.kind}`,
          message: t(`app.inbox.toast.${x.kind === 'noted' && x.name ? 'noted.buzz' : x.kind}`, {
            count: x.count ?? 1,
            when: x.when ?? '',
            name: x.name ?? '',
          }),
          actionLabel: x.undo ? t('app.thread.undo') : undefined,
          onAction: x.undo ? p.onUndo : undefined,
        },
      ]
    : [];
  return (
    <ToastHost
      toasts={toasts}
      onDismiss={p.onToastGone}
      dismissLabel={t('app.inbox.dismiss')}
      placement={size === 'phone' ? 'bottom' : 'end'}
      aboveTabs={p.aboveTabs}
      offset={p.offset}
    />
  );
}

/**
 * The Inbox's layout (plan/structure.md, Q18): on a phone one screen at a time; on a tablet the
 * list beside the thread; on a computer the list, the thread and, from 1440 px, the person beside
 * it. A quiet hint while nothing is open. Toasts float over it all.
 */
export function InboxSection(
  p: InboxToastsProps & { list: ReactNode; detail?: ReactNode; person?: ReactNode },
) {
  const t = useT();
  const size = useSize();
  const width = useWidth();
  return (
    <View style={styles.fill}>
      <ListDetail
        size={size}
        list={p.list}
        detail={p.detail}
        person={width >= PERSON_FROM ? p.person : undefined}
        hint={t('app.inbox.pick')}
        hintIcon="mail"
      />
      {/* On a phone it rises above "New email" or the composer at the bottom. */}
      <InboxToasts {...p} aboveTabs={size === 'phone'} />
    </View>
  );
}

const styles = StyleSheet.create(() => ({
  fill: { flex: 1, minWidth: 0, minHeight: 0 },
}));
