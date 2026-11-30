import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { INBOX_NOW } from '../../../../prototype/data/inbox.ts';
import { atHour } from '../../../../prototype/inbox-format.ts';
import { inboxPropsOf } from '../../../../prototype/inbox-props.ts';
import { railOf } from '../../../../prototype/inbox-rows.ts';
import { type InboxState, playInbox, scripts } from '../../../../prototype/inbox-scripts.ts';
import type { InboxAction } from '../../../../prototype/inbox-store.ts';
import { commonFor, sign } from '../../../../prototype/scenes-inbox-kit.ts';
import { IN_3_DAYS, MONDAY } from '../../../../prototype/write-scripts.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { ShellInboxView } from './shell-inbox-views.tsx';
import { type Size, SizeProvider } from './size.tsx';

/** A state and a few more steps after it, on screen at a size; what it dispatches is recorded. */
function show(state: InboxState, more: InboxAction[] = [], size: Size = 'phone') {
  const script = scripts[state];
  const { inbox, screen: at } = playInbox(
    { ...script, actions: [...script.actions, ...more] },
    sign,
  );
  const dispatch = vi.fn();
  const c = commonFor(script.net);
  render(
    <I18nProvider translator={createI18n({ catalogs: [{ en, es }], locale: 'en' })}>
      <SizeProvider size={size}>
        <ShellInboxView
          {...inboxPropsOf(inbox, at, size, sign, c, dispatch)}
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
const tap = (words: string | RegExp) => fireEvent.click(screen.getByText(words));
const closeSheet = () => fireEvent.click(screen.getAllByLabelText('Close').at(-1) as Element);

describe('the new email, its lines (C-111)', () => {
  it('a tap on a chip takes it off, From opens its sheet, and Cc and Bcc open', () => {
    const dispatch = show('inbox-write-copies');
    press('Remove Ravi Menon');
    sent(dispatch, { type: 'inbox-write-remove', field: 'cc', who: 'Ravi Menon' });
    press('From maya@lumennotes.example');
    sent(dispatch, { type: 'inbox-write-sheet', sheet: 'from' });
  });

  it('an empty line is a tap away, and Enter adds what she typed', () => {
    const dispatch = show('inbox-write-typing', [{ type: 'inbox-write-type', text: 'ravi' }]);
    fireEvent.click(screen.getByText('Cc and Bcc'));
    sent(dispatch, { type: 'inbox-write-copies' });
    const field = screen.getByDisplayValue('ravi');
    fireEvent.keyPress(field, { key: 'Enter', code: 'Enter', charCode: 13 });
    fireEvent.keyDown(field, { key: 'Enter', code: 'Enter', keyCode: 13 });
    sent(dispatch, { type: 'inbox-write-add', who: 'ravi' });
  });

  it('with Cc and Bcc open, a tap on an empty line types there', () => {
    const dispatch = show('inbox-write-typing', [{ type: 'inbox-write-copies' }]);
    press('Bcc');
    sent(dispatch, { type: 'inbox-write-field', field: 'bcc' });
  });

  it('its foot opens a file, a later time and the reminder', () => {
    const dispatch = show('inbox-write-typing');
    press('Add a file');
    sent(dispatch, { type: 'inbox-write-sheet', sheet: 'attach' });
    press('Send later');
    sent(dispatch, { type: 'inbox-write-sheet', sheet: 'later' });
    press('Remind me if no reply');
    sent(dispatch, { type: 'inbox-write-sheet', sheet: 'remind' });
  });

  it('a file still uploading can be taken off', () => {
    const dispatch = show('inbox-write-uploading');
    expect(screen.getAllByText('Uploading…').length).toBeGreaterThan(0);
    press('Remove Lumen Notes, November deck.pdf');
    sent(dispatch, { type: 'inbox-write-unattach', file: 'file-deck' });
  });
});

describe('the new email, its sheets (C-111, C-116)', () => {
  it('From offers her addresses, and closes', () => {
    const dispatch = show('inbox-write-from');
    tap('hello@lumennotes.example');
    sent(dispatch, { type: 'inbox-write-from', from: 'hello' });
    closeSheet();
    sent(dispatch, { type: 'inbox-write-sheet', sheet: null });
  });

  it('Send later offers times, and once one is set, clearing it', () => {
    const dispatch = show('inbox-write-later', [
      { type: 'inbox-write-later', at: MONDAY },
      {
        type: 'inbox-write-sheet',
        sheet: 'later',
      },
    ]);
    tap('Clear the time');
    sent(dispatch, { type: 'inbox-write-later', at: null });
    expect(screen.getAllByText('Schedule').length).toBeGreaterThan(0);
  });

  it('Send later picks a time: the day, then the hour, with Back to each step (INBOX-08)', () => {
    const dispatch = show('inbox-write-later');
    // The quick times say the day and the hour one way, with a comma.
    expect(screen.getByText('Monday, 8:00 AM')).toBeTruthy();
    tap('Pick a time');
    expect(screen.getByText('Which day?')).toBeTruthy();
    tap('Back');
    tap('Pick a time');
    // J10: "9 AM tomorrow" (her Friday's tomorrow is Saturday).
    tap('Sat, Nov 21');
    expect(screen.getByText('What time on Sat, Nov 21?')).toBeTruthy();
    tap('Back');
    tap('Sat, Nov 21');
    tap('9:00 AM');
    sent(dispatch, { type: 'inbox-write-later', at: atHour(INBOX_NOW, 1, 9) });
    // Picked, it starts over at the quick times; so does closing halfway.
    tap('Pick a time');
    closeSheet();
    sent(dispatch, { type: 'inbox-write-sheet', sheet: null });
    expect(screen.getByText('Pick a time')).toBeTruthy();
  });

  it('Add a file offers hers, each with its size', () => {
    const dispatch = show('inbox-write-typing', [{ type: 'inbox-write-sheet', sheet: 'attach' }]);
    tap('Metrics, October.xlsx');
    sent(dispatch, { type: 'inbox-write-attach', file: 'file-metrics' });
  });

  it('the reminder says it never writes to them, and picks a day', () => {
    const dispatch = show('inbox-write-remind');
    expect(screen.getAllByText(/we never write to jordan@fieldstone.example for you/).length).toBe(
      1,
    );
    tap('In 3 days');
    sent(dispatch, { type: 'inbox-write-remind', at: IN_3_DAYS });
    // "On a date": each date one line, a tap picks it.
    tap('Tue, Nov 24');
    sent(dispatch, { type: 'inbox-write-remind', at: atHour(INBOX_NOW, 4, 8) });
  });
});

describe('a thread’s new controls (C-111, C-112, C-116)', () => {
  it('reply all, forward and the reply’s reminder', () => {
    // On a phone Reply all and Forward are in "…", never a link floating under the mail.
    const dispatch = show('inbox-reply-all', [{ type: 'inbox-sheet', sheet: 'menu' }]);
    tap('Reply to the sender only');
    sent(dispatch, { type: 'inbox-sheet', sheet: null });
    sent(dispatch, { type: 'inbox-reply-all' });
    tap('Forward');
    sent(dispatch, { type: 'inbox-forward', id: 'conversation-omar-pilot', on: 'phone' });
    // On a phone the reminder sits behind "+", with a file and Send later.
    press('Add to your reply');
    tap('Remind me if no reply');
    sent(dispatch, { type: 'inbox-sheet', sheet: 'remind' });
  });

  it('a reply’s "+" on a phone: a file and Send later, each its own sheet', () => {
    const dispatch = show('inbox-replying');
    press('Add to your reply');
    tap('Add a file');
    sent(dispatch, { type: 'inbox-sheet', sheet: 'attach' });
    // The closed sheet keeps its title; the "+" is the first with the name.
    fireEvent.click(screen.getAllByLabelText('Add to your reply')[0] as Element);
    tap('Send later');
    sent(dispatch, { type: 'inbox-sheet', sheet: 'later' });
  });

  it('Cc and Bcc on a reply: its line opens the sheet, and Done closes it', () => {
    const dispatch = show('inbox-replying');
    // A phone's sheet says "Cc", read aloud whole.
    fireEvent.click(screen.getByRole('button', { name: 'Cc and Bcc' }));
    sent(dispatch, { type: 'inbox-sheet', sheet: 'copies' });
    const open = show('inbox-reply-copies');
    expect(screen.getAllByText('Sam Okafor').length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByText('Done').at(-1) as Element);
    sent(open, { type: 'inbox-sheet', sheet: null });
  });

  it('the reminder sheet on a thread picks a day and closes', () => {
    const dispatch = show('inbox-reply-all', [{ type: 'inbox-sheet', sheet: 'remind' }]);
    tap('In a week');
    sent(dispatch, expect.objectContaining({ type: 'inbox-remind' }) as InboxAction);
    closeSheet();
    sent(dispatch, { type: 'inbox-sheet', sheet: null });
  });

  it('snooze and the phone’s menu close back to the thread', () => {
    const dispatch = show('inbox-snooze-choices');
    closeSheet();
    sent(dispatch, { type: 'inbox-sheet', sheet: null });
    const menu = show('inbox-thread', [{ type: 'inbox-sheet', sheet: 'menu' }]);
    tap('Snooze');
    sent(menu, { type: 'inbox-sheet', sheet: 'snooze' });
  });

  it('the viewer shows the file, and closes', () => {
    const dispatch = show('inbox-viewer');
    expect(screen.getAllByText('First page').length).toBeGreaterThan(0);
    closeSheet();
    sent(dispatch, { type: 'inbox-file-close' });
  });

  it('a forward links back to the first conversation', () => {
    const dispatch = show('inbox-forwarded');
    fireEvent.click(screen.getByRole('link', { name: /Forwarded from/ }));
    sent(dispatch, { type: 'inbox-open', id: 'conversation-wen-contract' });
  });
});
