import { ToastHost } from '../components/Toast.tsx';

export interface RemovedToastProps {
  /** What was removed, said in full ("Removed “Tell me if they reply”"); none shows nothing. */
  message?: string;
  /** "Undo". */
  undo: string;
  onUndo?: () => void;
  onDismiss?: () => void;
}

/**
 * A removed step, said in a toast with Undo (SEND-04, C-045), above the tab bar: never a box left
 * in the list. It goes in the page's overlay, so it floats over the screen, not the recipe.
 */
export function RemovedToast({ message, undo, onUndo, onDismiss }: RemovedToastProps) {
  if (!message) return null;
  return (
    <ToastHost
      toasts={[{ id: 'removed', message, actionLabel: undo, onAction: onUndo }]}
      onDismiss={() => onDismiss?.()}
      aboveTabs
    />
  );
}
