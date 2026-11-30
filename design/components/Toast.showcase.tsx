import { useT } from '@buffcore/i18n/react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Board, navItems, noop, Stage, State } from './ShowcaseKit.showcase.tsx';
import { TabBar } from './TabBar.tsx';
import { Toast, ToastHost, type ToastItem } from './Toast.tsx';

/** Every state of the toast, light and dark: alone, stacked, and where it sits on each screen. */
export function ToastShowcase() {
  const t = useT();
  const dismiss = t('design.toast.dismiss');
  // `duration: 0` keeps each one on screen, so the showcase can show it.
  const undo: ToastItem = {
    id: 'undo',
    message: t('design.toast.archived'),
    actionLabel: t('design.toast.undo'),
    duration: 0,
  };
  const done: ToastItem = { id: 'done', message: t('design.toast.moved'), duration: 0 };
  const failed: ToastItem = {
    id: 'failed',
    message: t('design.toast.failed'),
    tone: 'error',
    actionLabel: t('design.toast.retry'),
    duration: 0,
  };
  return (
    <Board title={t('design.toast.name')}>
      <State caption={t('design.state.toastUndo')}>
        <Toast
          message={undo.message}
          actionLabel={undo.actionLabel}
          dismissLabel={dismiss}
          onAction={noop}
          onDismiss={noop}
        />
      </State>
      <State caption={t('design.state.toastPlain')}>
        <Toast message={done.message} dismissLabel={dismiss} onDismiss={noop} />
      </State>
      <State caption={t('design.state.toastError')}>
        <Toast
          tone="error"
          message={failed.message}
          actionLabel={failed.actionLabel}
          dismissLabel={dismiss}
          onAction={noop}
          onDismiss={noop}
        />
      </State>
      <State caption={t('design.state.toastPhone')}>
        <Stage height={360}>
          <View style={styles.fill} />
          <TabBar items={navItems(t)} current="inbox" onSelect={noop} />
          <ToastHost toasts={[done, undo]} onDismiss={noop} dismissLabel={dismiss} aboveTabs />
        </Stage>
      </State>
      <State caption={t('design.state.toastComputer')}>
        <Stage height={360}>
          <ToastHost
            toasts={[undo, failed]}
            onDismiss={noop}
            dismissLabel={dismiss}
            placement="end"
          />
        </Stage>
      </State>
    </Board>
  );
}

const styles = StyleSheet.create(() => ({
  fill: { flex: 1 },
}));
