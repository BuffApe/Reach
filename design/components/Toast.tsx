import { Icon, Text } from '@buffcore/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

/** `plain`: something happened. `error`: it failed, and the action is "Try again". */
export type ToastTone = 'plain' | 'error';

/** How long a plain toast stays, in milliseconds: a few seconds. An error stays longer. */
export const TOAST_MS = { plain: 5000, error: 8000 } as const;

export interface ToastItem {
  id: string;
  /** What happened, in plain words ("Archived."), through the caller's `t()`. */
  message: string;
  tone?: ToastTone;
  /** The one action ("Undo", "Try again"); a verb. Omit when there is nothing to take back. */
  actionLabel?: string;
  onAction?: () => void;
  /** Milliseconds on screen. Leave out for the tone's default; `0` stays until dismissed. */
  duration?: number;
}

export interface ToastProps {
  message: string;
  tone?: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
  /** Words for the close button ("Dismiss"). Leave out to show no close button. */
  dismissLabel?: string;
  onDismiss?: () => void;
}

/** One small message after an action, with at most one action of its own. */
export function Toast({
  message,
  tone = 'plain',
  actionLabel,
  onAction,
  dismissLabel,
  onDismiss,
}: ToastProps) {
  const error = tone === 'error';
  const ink = error ? 'error-on-solid' : 'text-inverse';
  return (
    <View
      accessibilityRole={error ? 'alert' : undefined}
      accessibilityLiveRegion={error ? 'assertive' : 'polite'}
      style={styles.toast(error)}
    >
      {error ? <Icon name="circle-alert" size="sm" color={ink} /> : null}
      <View style={styles.message}>
        <Text color={ink}>{message}</Text>
      </View>
      {actionLabel ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => styles.button(pressed)}
        >
          <Text weight="semibold" color={ink}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
      {dismissLabel ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={dismissLabel}
          onPress={onDismiss}
          style={({ pressed }) => styles.button(pressed)}
        >
          <Icon name="x" size="sm" color={ink} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** One toast in the host: it leaves by itself after its time, and when its action is used. */
function Slot({
  item,
  dismissLabel,
  onDismiss,
}: {
  item: ToastItem;
  dismissLabel?: string;
  onDismiss: (id: string) => void;
}) {
  const { id, tone = 'plain', duration = TOAST_MS[tone] } = item;
  useEffect(() => {
    if (duration <= 0) return;
    const timer = setTimeout(() => onDismiss(id), duration);
    return () => clearTimeout(timer);
  }, [id, duration, onDismiss]);
  return (
    <Toast
      message={item.message}
      tone={tone}
      actionLabel={item.actionLabel}
      onAction={() => {
        item.onAction?.();
        onDismiss(id);
      }}
      dismissLabel={dismissLabel}
      onDismiss={() => onDismiss(id)}
    />
  );
}

export interface ToastHostProps {
  toasts: readonly ToastItem[];
  onDismiss: (id: string) => void;
  dismissLabel?: string;
  /** `bottom`: centered at the bottom (a phone). `end`: at the bottom, end side (a computer). */
  placement?: 'bottom' | 'end';
  /** Sit above a tab bar instead of at the screen's edge. */
  aboveTabs?: boolean;
  /**
   * Sit this far above the bottom edge, over what is docked there (a phone thread's composer,
   * measured), so it never hides it. Wins over `aboveTabs`.
   */
  offset?: number;
  /** The most shown at once; the oldest wait their turn. */
  max?: number;
}

/**
 * Where toasts show: stacked at the bottom, the newest nearest the edge, over the screen. It takes
 * no taps itself, so the screen under it stays usable. Nothing moves in or out, so reduced motion
 * needs nothing special.
 */
export function ToastHost({
  toasts,
  onDismiss,
  dismissLabel,
  placement = 'bottom',
  aboveTabs = false,
  offset,
  max = 3,
}: ToastHostProps) {
  const shown = toasts.slice(-max);
  return (
    <View pointerEvents="box-none" style={styles.host(placement === 'end', aboveTabs, offset)}>
      {shown.map((item) => (
        <Slot key={item.id} item={item} dismissLabel={dismissLabel} onDismiss={onDismiss} />
      ))}
    </View>
  );
}

/** The queue a screen keeps: `show` adds a toast and gives its id, `dismiss` removes one. */
export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const count = useRef(0);
  const show = useCallback((toast: Omit<ToastItem, 'id'>) => {
    count.current += 1;
    const id = `toast-${count.current}`;
    setToasts((list) => [...list, { ...toast, id }]);
    return id;
  }, []);
  const dismiss = useCallback(
    (id: string) => setToasts((list) => list.filter((toast) => toast.id !== id)),
    [],
  );
  return { toasts, show, dismiss };
}

const styles = StyleSheet.create((theme) => ({
  host: (end: boolean, aboveTabs: boolean, offset?: number) => ({
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: offset ?? (aboveTabs ? theme.space['space-20'] : 0),
    alignItems: end ? 'flex-end' : 'center',
    gap: theme.space['space-2'],
    padding: theme.space['space-4'],
  }),
  toast: (error: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    width: '100%',
    maxWidth: theme.size['width-margin'],
    minHeight: theme.size.target,
    paddingStart: theme.space['space-4'],
    paddingEnd: theme.space['space-2'],
    borderRadius: theme.radius['radius-overlay'],
    backgroundColor: theme.color[error ? 'error-solid' : 'surface-inverse'],
    boxShadow: theme.shadow['shadow-overlay'],
  }),
  message: { flex: 1, minWidth: 0, paddingVertical: theme.space['space-3'] },
  button: (pressed: boolean) => ({
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: theme.size.target,
    minHeight: theme.size.target,
    paddingHorizontal: theme.space['space-2'],
    borderRadius: theme.radius['radius-control'],
    opacity: pressed ? 0.7 : 1,
  }),
}));
