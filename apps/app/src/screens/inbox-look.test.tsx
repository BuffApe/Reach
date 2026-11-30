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

/** One inbox state on screen, its props built as the prototype builds them; taps are recorded. */
function show(state: InboxState, size: Size = 'phone', locale: 'en' | 'es' = 'en') {
  const script = scripts[state];
  const { inbox, screen: at } = playInbox(script, sign);
  const dispatch = vi.fn();
  const c = commonFor(script.net, locale);
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  const props = inboxPropsOf(inbox, at, size, sign, c, dispatch);
  const view = render(
    <I18nProvider translator={translator}>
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
  return { dispatch, view };
}

const tap = (words: string | RegExp) => fireEvent.click(screen.getByText(words));
const sent = (dispatch: ReturnType<typeof vi.fn>, action: InboxAction) =>
  expect(dispatch).toHaveBeenCalledWith(action);

describe('the Inbox on a phone (Q18, C-020)', () => {
  it('opens on her views, each with its count, and "New email" is the one primary', () => {
    const { dispatch } = show('inbox-views');
    for (const words of ['For me', 'Shared', 'Everything', 'maya@', 'hello@', 'Snoozed', 'Spam']) {
      expect(screen.getByText(words)).toBeTruthy();
    }
    expect(screen.getByLabelText('For me, 4')).toBeTruthy();
    expect(screen.getByLabelText('Shared, 7')).toBeTruthy();
    tap('For me');
    sent(dispatch, { type: 'inbox-view', view: 'for-me' });
    tap('New email');
    sent(dispatch, { type: 'inbox-new', on: 'phone' });
    fireEvent.click(screen.getByLabelText('Search'));
    sent(dispatch, { type: 'inbox-search' });
  });

  it('says what will land here before anything has', () => {
    show('inbox-nothing');
    expect(screen.getByText('Replies from your people will land here')).toBeTruthy();
    expect(screen.queryByLabelText('For me, 4')).toBeNull();
  });

  it('lists a view: who, the subject, the last line, who holds it and who is replying', () => {
    const { dispatch } = show('inbox-shared');
    expect(screen.getByText('Dana Whitfield')).toBeTruthy();
    expect(screen.getAllByText('Sam is replying').length).toBeGreaterThan(0);
    tap('Dana Whitfield');
    sent(dispatch, { type: 'inbox-open', id: 'conversation-dana-weekly' });
  });

  it('says why each is hers: a mention, and a reminder that came back', () => {
    show('inbox-for-me');
    // The quiet lead after its glyph, then the words it introduces (SYS-17); a row with no lead
    // shows its subject on a phone (INBOX-04).
    expect(screen.getByText('Sam mentioned you:')).toBeTruthy();
    expect(screen.getByText('@')).toBeTruthy();
    expect(screen.getByText(/^@Maya can you join the call\?/)).toBeTruthy();
    expect(screen.getByText('No reply since Monday.')).toBeTruthy();
    expect(screen.getByText('Re: Lumen Notes, November update')).toBeTruthy();
  });

  it('acts on several chosen at once', () => {
    const { dispatch } = show('inbox-select');
    expect(screen.getByText('2 selected')).toBeTruthy();
    tap('Done');
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'inbox-bulk', action: 'done' }),
    );
    tap('Hand to Sam');
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'inbox-bulk', action: 'hand' }),
    );
    // The bar takes New email's place at the bottom, in thumb reach (INBOX-14).
    expect(screen.queryByText('New email')).toBeNull();
    tap('Select all');
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'inbox-select' }));
    fireEvent.click(screen.getByLabelText('Clear the selection'));
    sent(dispatch, { type: 'inbox-select', ids: [] });
  });

  it('a quiet empty view says what would be there', () => {
    show('inbox-empty-view');
    expect(screen.getByText('Nothing in Spam')).toBeTruthy();
  });
});

describe('a thread (C-020, C-021, C-114, C-023)', () => {
  it('fills the phone: the person, what it answers, Sam’s note, and the composer', () => {
    const { dispatch } = show('inbox-thread');
    expect(screen.getAllByText('Priya Nair').length).toBeGreaterThan(0);
    expect(screen.getByText('Only the team sees this')).toBeTruthy();
    expect(screen.getByText('All checks pass')).toBeTruthy();
    // Mail to maya@ is hers from the start: her face, and nobody to hand her own mail to.
    expect(screen.getByText('You have this')).toBeTruthy();
    expect(screen.queryByText(/Hand to/)).toBeNull();
    expect(screen.queryByText(/Signed:/)).toBeNull();
    expect(screen.getByLabelText('Add to your reply')).toBeTruthy();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('what nobody holds is one tap to hold, and a computer says how it is signed', () => {
    const { dispatch } = show('inbox-long');
    tap("I'm on it");
    sent(dispatch, { type: 'inbox-thread', id: 'conversation-tomas-seats', act: { kind: 'hold' } });
    show('inbox-thread', 'desktop');
    expect(screen.getByText(/Signed:/)).toBeTruthy();
  });

  it('a phone says under his bubble that Sam sent it as Maya (C-113)', () => {
    show('inbox-reply-as');
    expect(screen.getAllByText('Sent by Sam as Maya, from maya@').length).toBeGreaterThan(0);
    expect(screen.getByText('Maya’s own mail')).toBeTruthy();
  });

  it('a note offers the team to mention with "@"', () => {
    const { dispatch } = show('inbox-mention');
    fireEvent.click(screen.getByRole('button', { name: /Sam Okafor/ }));
    sent(dispatch, { type: 'inbox-mention', who: 'sam' });
  });

  it('says Sam has it and is replying, and Take it takes it back', () => {
    const { dispatch } = show('inbox-replying');
    expect(screen.getByText(/Sam has this/)).toBeTruthy();
    // It answers the update: one tap opens its results (C-023).
    fireEvent.click(screen.getByText(/The CSV export is live/));
    sent(dispatch, { type: 'send-results' } as unknown as InboxAction);
    tap('Take it');
    sent(dispatch, { type: 'inbox-thread', id: 'conversation-dana-weekly', act: { kind: 'take' } });
  });

  it('asks before a second reply, and can still send', () => {
    const { dispatch } = show('inbox-second-reply');
    expect(screen.getByText(/Sam replied 1 minute ago\. Send yours too\?/)).toBeTruthy();
    tap('Send anyway');
    sent(dispatch, { type: 'inbox-send-anyway' });
    tap('Keep mine as a draft');
    sent(dispatch, { type: 'inbox-ask-cancel' });
  });

  it('folds the older emails of a long thread: a phone opens on the newest (INBOX-01)', () => {
    const { dispatch, view } = show('inbox-long');
    tap(/Show 9 earlier emails/);
    sent(dispatch, { type: 'inbox-earlier' });
    view.unmount();
    show('inbox-long', 'desktop');
    expect(screen.getByText('Show 6 earlier emails')).toBeTruthy();
  });

  it('a phone shows Priya’s newest question and Sam’s note, the older mail a tap away', () => {
    show('inbox-thread');
    expect(screen.getByText('Show 3 earlier emails')).toBeTruthy();
    expect(screen.getByText(/Two questions before Thursday/)).toBeTruthy();
    expect(screen.queryByText(/great to meet you at demo day/)).toBeNull();
    // The hint names her by first name; Send is the round arrow at the pill's end.
    expect(screen.getByPlaceholderText('Reply to Priya…')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy();
  });

  it('says she asked not to be emailed, and offers a note instead', () => {
    const { dispatch } = show('inbox-opted-out');
    expect(screen.getByText(/Hana asked us not to email them/)).toBeTruthy();
    expect(screen.getByText('They asked not to be emailed')).toBeTruthy();
    // The note is to the team, never to Hana (INBOX-23).
    tap('Ask the team in a note');
    sent(dispatch, { type: 'inbox-mode', mode: 'note' });
  });

  it('brings a reminder back: Done, or "Remind me again", with nothing to cancel', () => {
    const { dispatch } = show('inbox-reminder');
    expect(screen.getByText('No reply since Monday')).toBeTruthy();
    expect(screen.queryByText('Cancel reminder')).toBeNull();
    tap('Remind me again');
    sent(dispatch, { type: 'inbox-sheet', sheet: 'snooze' });
    tap('Done');
    sent(dispatch, {
      type: 'inbox-thread',
      id: 'conversation-lena-portfolio',
      act: { kind: 'done' },
    });
  });

  it('tells her Sam picked it up first, and a teammate who may not take it', () => {
    show('inbox-race');
    expect(screen.getByText(/Sam picked this up first/)).toBeTruthy();
    show('inbox-denied');
    // The bar says whose it is; no toast says it again, or speaks of handing it over (INBOX-13).
    expect(screen.getByText('Maya’s own mail')).toBeTruthy();
    expect(screen.queryByText(/can hand it over/)).toBeNull();
    // Her own mail: Sam is already writing a note, so nothing asks him to again (INBOX-10).
    expect(screen.queryByText('Ask in a note')).toBeNull();
  });

  it('a watcher reads and notes, and never replies', () => {
    show('inbox-watcher');
    // The bar says one word, the quiet line what watching allows (INBOX-10).
    expect(screen.getByText('Watching')).toBeTruthy();
    expect(screen.getByText('Read and add notes')).toBeTruthy();
    expect(screen.queryByText('Reply')).toBeNull();
  });

  it('snoozes until a time she picks, then says so with Undo', () => {
    const choices = show('inbox-snooze-choices');
    expect(screen.getByText('Snooze until')).toBeTruthy();
    // One tap does it: a row, never a radio (SYS-02).
    fireEvent.click(screen.getByRole('button', { name: /Thursday,? 8:00 AM/ }));
    sent(choices.dispatch, { type: 'inbox-snooze', until: '2026-11-26T13:00:00.000Z' });
    choices.view.unmount();
    const { dispatch } = show('inbox-snoozed');
    expect(screen.getByText(/^Snoozed until Thursday,? 8:00 AM\.$/)).toBeTruthy();
    tap('Undo');
    sent(dispatch, { type: 'inbox-undo' });
  });

  it('offline, it says so and keeps her words', () => {
    show('inbox-offline');
    expect(screen.getAllByText(/You're offline/).length).toBeGreaterThan(0);
  });
});

describe('search, and the wider screens', () => {
  it('finds in plain words', () => {
    const { dispatch } = show('inbox-search');
    expect(screen.getByText(/1 conversation for/)).toBeTruthy();
    const go = screen.getAllByText('Search');
    fireEvent.click(go[go.length - 1] as HTMLElement);
    sent(dispatch, { type: 'inbox-find' });
  });

  it('on a tablet, the views fill the list pane beside a hint', () => {
    show('inbox-views', 'tablet');
    expect(screen.getByText('Pick a conversation to read it here.')).toBeTruthy();
    expect(screen.getByText('For me')).toBeTruthy();
  });

  it('on a computer, one column holds the sections, the views and the team', () => {
    const { dispatch } = show('inbox-thread', 'desktop');
    for (const words of ['Home', 'People', 'Inbox', 'Addresses', 'Team']) {
      expect(screen.getAllByText(words).length).toBeGreaterThan(0);
    }
    expect(screen.getByText('Replying to Dana')).toBeTruthy();
    tap('Shared');
    sent(dispatch, { type: 'inbox-view', view: 'shared' });
  });

  it('speaks Spanish', () => {
    show('inbox-views', 'phone', 'es');
    expect(screen.getByText('Nuevo correo')).toBeTruthy();
  });
});
