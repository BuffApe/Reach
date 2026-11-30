import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { INBOX_NOW } from '../../../../prototype/data/inbox.ts';
import { mayAsFor } from '../../../../prototype/inbox-page.ts';
import { inboxPropsOf } from '../../../../prototype/inbox-props.ts';
import { railOf } from '../../../../prototype/inbox-rows.ts';
import { type InboxState, playInbox, scripts } from '../../../../prototype/inbox-scripts.ts';
import type { InboxAction } from '../../../../prototype/inbox-store.ts';
import { commonFor, sign } from '../../../../prototype/scenes-inbox-kit.ts';
import { noSendAs } from '../../../../prototype/sendas-store.ts';
import { yesToday } from '../../../../prototype/write-scripts.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { ShellInboxView } from './shell-inbox-views.tsx';
import { type Size, SizeProvider } from './size.tsx';

/** One state on screen, its props built as the prototype builds them; taps are recorded. */
function show(state: InboxState, size: Size = 'phone', locale: 'en' | 'es' = 'en') {
  const script = scripts[state];
  const { inbox, screen: at } = playInbox(script, sign);
  const dispatch = vi.fn();
  const c = commonFor(script.net, locale);
  const mayAs = mayAsFor({ ...noSendAs, grants: script.yes ? [yesToday] : [] }, INBOX_NOW);
  render(
    <I18nProvider translator={createI18n({ catalogs: [{ en, es }], locale })}>
      <SizeProvider size={size}>
        <ShellInboxView
          {...inboxPropsOf(inbox, at, size, sign, c, dispatch, mayAs)}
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
const tap = (words: string | RegExp) => fireEvent.click(screen.getByText(words));
const seen = (words: string | RegExp) =>
  expect(screen.getAllByText(words).length).toBeGreaterThan(0);

describe('the new email (C-111)', () => {
  it('fills a phone with its own close, and To takes a name or any address', () => {
    const dispatch = show('inbox-write-empty');
    seen('New email');
    fireEvent.change(screen.getByPlaceholderText('A name or an email address'), {
      target: { value: 'ra' },
    });
    sent(dispatch, { type: 'inbox-write-type', text: 'ra' });
    fireEvent.click(screen.getByLabelText('Close. Your draft is kept.'));
    sent(dispatch, { type: 'inbox-write-close' });
  });

  it('suggests her people as she types, and a tap adds one', () => {
    const dispatch = show('inbox-write-suggest');
    tap('Ravi Menon');
    sent(dispatch, { type: 'inbox-write-add', who: 'Ravi Menon' });
  });

  it('marks an address new to People, says the cost and sends', () => {
    const dispatch = show('inbox-write-typing');
    seen('jordan@fieldstone.example');
    seen('New');
    seen('at most $0.01');
    seen('From');
    tap('Send');
    sent(dispatch, { type: 'inbox-write-send' });
  });

  it('opens Cc and Bcc, and says nobody sees who is in Bcc', () => {
    show('inbox-write-copies');
    seen('Ravi Menon');
    seen("Nobody sees who's in Bcc, not even each other.");
  });

  it('a teammate sends from her address only with her yes, and says until when', () => {
    show('inbox-write-as');
    seen('maya@lumennotes.example');
    seen('Goes as Maya, allowed until 6:00 PM.');
  });

  it('says a file is too big before she taps Send, and Send waits', () => {
    show('inbox-write-too-big');
    seen('Too big for email (61 MB of 25 MB). Share a link to it in your words instead.');
    seen('A file is too big to send. Remove it to send the rest.');
    expect(screen.getByText('Send').closest('[aria-disabled="true"]')).not.toBeNull();
  });

  it('asks first when she asked us to stop, and she decides', () => {
    const dispatch = show('inbox-write-stop');
    seen('Send to Hana Okafor anyway?');
    tap('Send anyway');
    sent(dispatch, { type: 'inbox-write-send-anyway' });
  });

  it('a reminder only reminds her, and the line says when', () => {
    show('inbox-write-reminded');
    seen("If there's no reply by Monday, 8:00 AM, it comes back to you.");
  });

  it('offline, it is kept in Drafts', () => {
    show('inbox-write-offline');
    seen("You're offline. It's kept in Drafts, and you can send it when you're back.");
  });

  it('beside the list on a computer, as the thread would be', () => {
    show('inbox-write-copies', 'desktop');
    seen('New email');
    expect(screen.getByDisplayValue('Good to meet you at demo day')).toBeTruthy();
  });
});

describe('Sent and Drafts (C-111)', () => {
  it('Drafts says where each was started, and opens it', () => {
    const dispatch = show('inbox-drafts');
    seen('Started on your phone.');
    seen('Started on your computer.');
    tap('Omar Haddad and Ravi Menon');
    sent(dispatch, { type: 'inbox-draft-open', id: 'draft-2' });
  });

  it('Sent says who sent each, and as whom', () => {
    show('inbox-sent-view');
    seen('Sent by Sam as Maya:');
  });

  it('a thread says who sent it as whom, and whom it also went to', () => {
    const dispatch = show('inbox-reply-all', 'desktop');
    seen(/Cc: Nadia Haddad/);
    // Reply all says whom it goes to by first name, so the line fits (INBOX-06).
    seen('Omar and Nadia');
    // A quiet glyph on the newest mail block's head (look C's ↶), named aloud.
    fireEvent.click(screen.getByLabelText('Reply to the sender only'));
    sent(dispatch, { type: 'inbox-reply-all' });
  });
});

describe('reading mail (C-112)', () => {
  it('a computer says why its pictures wait, in full, inside the mail', () => {
    show('inbox-letter', 'desktop');
    seen("Pictures are off for this sender, so they can't tell you opened it.");
    tap('Always show from this sender');
  });

  it('a newsletter: pictures wait, its links say where they go, and its end is a tap away', () => {
    const dispatch = show('inbox-letter');
    seen('smallteams.example/issues/48');
    tap('Show images');
    sent(dispatch, { type: 'inbox-images', message: 'n1' });
    // On a phone it is one line above the letter: short words, and the two answers.
    seen('Pictures are off');
    tap('Always show');
    sent(dispatch, { type: 'inbox-trust', address: 'letter@smallteams.example' });
    tap('Show the whole message');
    sent(dispatch, { type: 'inbox-whole', message: 'n1' });
  });

  it('offline, the words show and the pictures wait', () => {
    show('inbox-letter-offline');
    seen("You're offline. Pictures show when you're back.");
  });

  it('a plain reply folds the history it repeats', () => {
    const dispatch = show('inbox-quoted');
    tap('Show earlier');
    sent(dispatch, { type: 'inbox-quoted', message: 'j3' });
  });

  it('files say their kind and size; a PDF opens, a spreadsheet saves', () => {
    const dispatch = show('inbox-files');
    seen('Contractor agreement, final.pdf');
    seen(/^Spreadsheet · 18/);
    tap('Save');
    sent(dispatch, { type: 'inbox-file', message: 'w2', file: 'wf3' });
  });

  it('a sender we could not confirm is said above the mail, and Not spam lets mail in', () => {
    const dispatch = show('inbox-unconfirmed');
    seen("We couldn't confirm this came from paypal.example. Be careful with its links.");
    seen('paypal-account-check.example/login');
    tap('Not spam');
    sent(dispatch, { type: 'inbox-not-spam', ids: ['conversation-paypal-hold'] });
  });

  it('reads the same in Spanish', () => {
    show('inbox-letter', 'phone', 'es');
    seen('Mostrar imágenes');
    seen('Mostrar el mensaje completo');
  });
});
