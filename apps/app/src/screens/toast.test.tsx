import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastShowcase } from '../../../../design/components/Toast.showcase.tsx';
import {
  Toast,
  ToastHost,
  type ToastItem,
  useToasts,
} from '../../../../design/components/Toast.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

const tap = (words: string) => fireEvent.click(screen.getByText(words));
const noop = () => {};

afterEach(() => vi.useRealTimers());

describe('Toast', () => {
  it('says what happened and takes it back with its one action', () => {
    const onAction = vi.fn();
    show(<Toast message="Archived." actionLabel="Undo" onAction={onAction} />);
    tap('Undo');
    expect(screen.getByText('Archived.')).toBeTruthy();
    expect(onAction).toHaveBeenCalledOnce();
  });

  it('has no action when there is nothing to take back', () => {
    show(<Toast message="Saved." />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('can be dismissed with a close button that has words', () => {
    const onDismiss = vi.fn();
    show(<Toast message="Saved." dismissLabel="Dismiss" onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('says a failure as an alert, with Try again', () => {
    const onAction = vi.fn();
    show(
      <Toast
        tone="error"
        message="Couldn't archive."
        actionLabel="Try again"
        onAction={onAction}
      />,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    tap('Try again');
    expect(onAction).toHaveBeenCalledOnce();
  });
});

const item = (id: string, extra: Partial<ToastItem> = {}): ToastItem => ({
  id,
  message: `Message ${id}`,
  ...extra,
});

describe('ToastHost', () => {
  it('stacks the newest ones, and no more than its maximum', () => {
    show(<ToastHost toasts={[item('a'), item('b'), item('c')]} max={2} onDismiss={noop} />);
    expect(screen.queryByText('Message a')).toBeNull();
    expect(screen.getByText('Message b')).toBeTruthy();
    expect(screen.getByText('Message c')).toBeTruthy();
  });

  it('runs the action and leaves when it is used', () => {
    const onAction = vi.fn();
    const onDismiss = vi.fn();
    show(
      <ToastHost toasts={[item('a', { actionLabel: 'Undo', onAction })]} onDismiss={onDismiss} />,
    );
    tap('Undo');
    expect(onAction).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledWith('a');
  });

  it('leaves by itself after a few seconds, and an error stays longer', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    show(<ToastHost toasts={[item('a'), item('b', { tone: 'error' })]} onDismiss={onDismiss} />);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledWith('a');
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(onDismiss).toHaveBeenCalledWith('b');
  });

  it('stays until dismissed when its duration is 0', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    show(<ToastHost toasts={[item('a', { duration: 0 })]} onDismiss={onDismiss} />);
    act(() => {
      vi.advanceTimersByTime(60000);
    });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('dismisses from the close button', () => {
    const onDismiss = vi.fn();
    show(<ToastHost toasts={[item('a')]} dismissLabel="Dismiss" onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledWith('a');
  });
});

function Queue() {
  const { toasts, show: add, dismiss } = useToasts();
  return (
    <>
      <button type="button" onClick={() => add({ message: 'Archived.', duration: 0 })}>
        archive
      </button>
      <ToastHost toasts={toasts} onDismiss={dismiss} dismissLabel="Dismiss" />
    </>
  );
}

describe('useToasts', () => {
  it('adds a toast, and removes it when it is dismissed', () => {
    show(<Queue />);
    tap('archive');
    expect(screen.getByText('Archived.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText('Archived.')).toBeNull();
  });
});

describe('ToastShowcase', () => {
  it('shows every state, in English and in Spanish', () => {
    const first = show(<ToastShowcase />);
    expect(screen.getByText('With undo')).toBeTruthy();
    expect(screen.getAllByText('Undo').length).toBeGreaterThan(0);
    first.unmount();
    show(<ToastShowcase />, 'es');
    expect(screen.getByText('Con deshacer')).toBeTruthy();
  });
});
