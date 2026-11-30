import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { inboxPropsOf } from '../../../../prototype/inbox-props.ts';
import { railOf } from '../../../../prototype/inbox-rows.ts';
import { type InboxState, playInbox, scripts } from '../../../../prototype/inbox-scripts.ts';
import type { InboxAction } from '../../../../prototype/inbox-store.ts';
import { commonFor, sign } from '../../../../prototype/scenes-inbox-kit.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { ShellInboxView } from './shell-inbox-views.tsx';
import { type Size, SizeProvider } from './size.tsx';

/** The window's width: a computer's 1280 px unless a test widens it. */
const win = vi.hoisted(() => ({ width: 1280 }));
vi.mock('react-native', async (actual) => ({
  ...(await actual<typeof import('react-native')>()),
  useWindowDimensions: () => ({ width: win.width, height: 900, scale: 1, fontScale: 1 }),
}));

/** A state, a few more taps after it, on screen at a size; what it dispatches is recorded. */
function show(state: InboxState, size: Size = 'phone', more: InboxAction[] = []) {
  const script = scripts[state];
  const { inbox, screen: at } = playInbox(
    { ...script, actions: [...script.actions, ...more] },
    sign,
  );
  const dispatch = vi.fn();
  const c = commonFor(script.net);
  const props = inboxPropsOf(inbox, at, size, sign, c, dispatch);
  render(
    <I18nProvider translator={createI18n({ catalogs: [{ en, es }], locale: 'en' })}>
      <SizeProvider size={size}>
        <ShellInboxView
          {...props}
          balance="$1.94"
          onSelect={vi.fn()}
          rail={railOf(inbox, c, dispatch)}
        />
      </SizeProvider>
    </I18nProvider>,
  );
  return dispatch;
}

const sent = (dispatch: ReturnType<typeof vi.fn>, action: InboxAction) =>
  expect(dispatch).toHaveBeenCalledWith(action);
const press = (label: string | RegExp) => fireEvent.click(screen.getByLabelText(label));

describe('the Inbox, its other ways', () => {
  it('a phone list goes back to the views, and the pen writes', () => {
    const dispatch = show('inbox-for-me');
    press('Back');
    sent(dispatch, { type: 'inbox-views' });
    fireEvent.click(screen.getByText('New email'));
    sent(dispatch, { type: 'inbox-new', on: 'phone' });
  });

  it('a tablet list names its view, and opens the views from its head', () => {
    const dispatch = show('inbox-for-me', 'tablet');
    press('For me. Show every view');
    sent(dispatch, { type: 'inbox-views' });
    press('Search');
    sent(dispatch, { type: 'inbox-search' });
    press('New email');
    sent(dispatch, { type: 'inbox-new', on: 'tablet' });
  });

  it('a phone thread’s More offers the holder action, snooze and Done', () => {
    const closed = show('inbox-thread');
    press('More');
    sent(closed, { type: 'inbox-sheet', sheet: 'menu' });
    const dispatch = show('inbox-thread', 'phone', [{ type: 'inbox-sheet', sheet: 'menu' }]);
    fireEvent.click(screen.getAllByText('Snooze').at(-1) as HTMLElement);
    sent(dispatch, { type: 'inbox-sheet', sheet: 'snooze' });
    fireEvent.click(screen.getAllByText('Done').at(-1) as HTMLElement);
    sent(dispatch, {
      type: 'inbox-thread',
      id: 'conversation-priya-update',
      act: { kind: 'done' },
    });
  });

  it('a computer thread’s head snoozes and marks done', () => {
    const dispatch = show('inbox-thread', 'desktop');
    press('Snooze');
    sent(dispatch, { type: 'inbox-sheet', sheet: 'snooze' });
    fireEvent.click(screen.getAllByText('Done').at(-1) as HTMLElement);
    sent(dispatch, {
      type: 'inbox-thread',
      id: 'conversation-priya-update',
      act: { kind: 'done' },
    });
    fireEvent.click(screen.getByText('Search'));
    sent(dispatch, { type: 'inbox-search' });
  });

  it('writes a reply or switches to a note', () => {
    const dispatch = show('inbox-thread');
    fireEvent.change(screen.getByPlaceholderText('Reply to Priya…'), {
      target: { value: 'Hi Priya' },
    });
    sent(dispatch, { type: 'inbox-draft', text: 'Hi Priya', on: 'phone' });
    fireEvent.click(screen.getByText('Note'));
    sent(dispatch, { type: 'inbox-mode', mode: 'note' });
  });

  it('her reply sent says so, with Undo', () => {
    const dispatch = show('inbox-sent');
    expect(screen.getByText('Sent.')).toBeTruthy();
    fireEvent.click(screen.getAllByText('Undo').at(-1) as HTMLElement);
    sent(dispatch, { type: 'inbox-undo' });
  });

  it('a toast goes when dismissed', () => {
    const dispatch = show('inbox-snoozed');
    press('Dismiss');
    sent(dispatch, { type: 'inbox-toast-gone' });
  });

  it('search before she searches says how, and opens a result', () => {
    const dispatch = show('inbox-views', 'phone', [{ type: 'inbox-search' }]);
    expect(screen.getByText("Type it the way you'd ask a friend.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search in plain words'), {
      target: { value: 'demo day' },
    });
    sent(dispatch, { type: 'inbox-query', text: 'demo day' });
    press('Back');
    sent(dispatch, { type: 'inbox-views' });
    const found = show('inbox-search');
    fireEvent.click(screen.getAllByText('Priya Nair').at(-1) as HTMLElement);
    sent(found, { type: 'inbox-open', id: 'conversation-priya-update' });
  });

  it('loading says so while Shared is on its way', () => {
    show('inbox-slow');
    expect(
      screen.getAllByRole('progressbar', { name: en['app.load.title'] }).length,
    ).toBeGreaterThan(0);
  });

  it('a thread on its way keeps its bar, back and all, over the loading rows (INBOX-19)', () => {
    const dispatch = show('inbox-thread-slow');
    expect(screen.getByRole('progressbar', { name: en['app.load.title'] })).toBeTruthy();
    expect(screen.queryByText(/nothing was charged/i)).toBeNull();
    press('Back');
    expect(dispatch).toHaveBeenCalled();
  });

  it('at 1440 px the person sits beside the thread, and a note starts from there', () => {
    win.width = 1440;
    const dispatch = show('inbox-thread', 'desktop');
    expect(screen.getByText('priya.nair@example.com')).toBeTruthy();
    fireEvent.click(screen.getAllByText('Note').at(-1) as HTMLElement);
    sent(dispatch, { type: 'inbox-mode', mode: 'note' });
    // Email, beside Note, turns the composer back to a reply (INBOX-17).
    fireEvent.click(screen.getByRole('button', { name: 'Email' }));
    sent(dispatch, { type: 'inbox-mode', mode: 'reply' });
    win.width = 1280;
  });

  it('a long thread on a computer shows the older emails as lines', () => {
    const dispatch = show('inbox-long', 'desktop');
    fireEvent.click(screen.getByText(/Show 6 earlier emails/));
    sent(dispatch, { type: 'inbox-earlier' });
  });

  it('the race on a computer still lets the owner take it', () => {
    const dispatch = show('inbox-race', 'desktop');
    fireEvent.click(screen.getByLabelText('Take it'));
    sent(dispatch, { type: 'inbox-thread', id: 'conversation-tomas-seats', act: { kind: 'take' } });
  });

  it('a denied teammate is already writing a note on her own mail, so nothing asks again', () => {
    show('inbox-denied');
    expect(screen.queryByText('Ask in a note')).toBeNull();
    expect(screen.getByPlaceholderText(/A note for the team/)).toBeTruthy();
  });

  it('a teammate denied on a shared address asks in a note instead', () => {
    const ines = 'conversation-ines-invoice';
    const dispatch = show('inbox-views', 'phone', [
      { type: 'inbox-as', as: 'sam' },
      { type: 'inbox-open', id: ines },
      { type: 'inbox-thread', id: ines, act: { kind: 'take' } },
    ]);
    fireEvent.click(screen.getByText('Ask in a note'));
    sent(dispatch, { type: 'inbox-mode', mode: 'note' });
  });
});
