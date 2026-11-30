import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ComposerShowcase } from '../../../../design/components/Composer.showcase.tsx';
import { Composer, type ComposerProps } from '../../../../design/components/Composer.tsx';
import { DraftCard } from '../../../../design/components/DraftCard.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

const noop = () => {};
const tap = (words: string) => fireEvent.click(screen.getByText(words));
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

const base: ComposerProps = {
  mode: 'reply',
  onMode: noop,
  from: { label: 'maya@', person: { name: 'Maya Torres', team: true } },
  onFrom: noop,
  to: { label: 'Priya Nair', person: { name: 'Priya Nair' } },
  onTo: noop,
  body: 'Thanks, it looks right.',
  bodyHint: 'Reply to Priya…',
  onBody: noop,
  attachments: [{ id: 'f', name: 'invoice.pdf', size: '84 KB' }],
  onAttach: noop,
  onRemove: noop,
  onLater: noop,
  checks: 'All checks pass',
  cost: 'at most $0.01',
  onSend: noop,
  words: {
    reply: 'Reply',
    note: 'Note',
    from: 'From',
    to: 'To',
    private: 'Only the team sees this',
    attach: 'Add a file',
    remove: 'Remove',
    later: 'Send later',
    send: 'Send',
    sending: 'Sending…',
    sent: 'Sent.',
    undo: 'Undo',
    failed: "Couldn't send. Nothing went out.",
    offline: "You're offline.",
  },
};

describe('Composer', () => {
  it('shows Reply and Note, who it is from and to, the file, the checks and the cost', () => {
    show(<Composer {...base} />);
    expect(screen.getByText('Reply')).toBeTruthy();
    expect(screen.getByText('maya@')).toBeTruthy();
    expect(screen.getByText('Priya Nair')).toBeTruthy();
    expect(screen.getByText('invoice.pdf')).toBeTruthy();
    expect(screen.getByText('All checks pass')).toBeTruthy();
    expect(screen.getByText('at most $0.01')).toBeTruthy();
    // No label over the field: what it is for is the hint inside it.
    expect(screen.getByPlaceholderText('Reply to Priya…')).toBeTruthy();
  });

  it('changes to a note, who it is from and to, and sends it later', () => {
    const onMode = vi.fn();
    const onFrom = vi.fn();
    const onTo = vi.fn();
    const onLater = vi.fn();
    show(<Composer {...base} onMode={onMode} onFrom={onFrom} onTo={onTo} onLater={onLater} />);
    tap('Note');
    press('From maya@');
    press('To Priya Nair');
    press('Send later');
    expect(onMode).toHaveBeenCalledWith('note');
    expect(onFrom).toHaveBeenCalledOnce();
    expect(onTo).toHaveBeenCalledOnce();
    expect(onLater).toHaveBeenCalledOnce();
  });

  it('sends with its one button, and removes a file', () => {
    const onSend = vi.fn();
    const onRemove = vi.fn();
    show(<Composer {...base} onSend={onSend} onRemove={onRemove} />);
    tap('Send');
    press('Remove invoice.pdf');
    expect(onSend).toHaveBeenCalledOnce();
    expect(onRemove).toHaveBeenCalledWith('f');
  });

  it('cannot send an empty message', () => {
    const onSend = vi.fn();
    show(<Composer {...base} body="  " onSend={onSend} />);
    tap('Send');
    expect(onSend).not.toHaveBeenCalled();
  });

  it('says when it is scheduled, and a check that needs a look', () => {
    show(
      <Composer
        {...base}
        checks="Quiet hours: it would arrive at 2 AM"
        checksStatus="warning"
        scheduledNote="Goes out tomorrow at 10 AM."
      />,
    );
    expect(screen.getByText('Quiet hours: it would arrive at 2 AM')).toBeTruthy();
    expect(screen.getByText('Goes out tomorrow at 10 AM.')).toBeTruthy();
  });

  it('says a note is only for the team, with no from, to or schedule', () => {
    show(<Composer {...base} mode="note" />);
    expect(screen.getByText('Only the team sees this')).toBeTruthy();
    expect(screen.queryByText('From')).toBeNull();
    expect(screen.queryByText('All checks pass')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Send later' })).toBeNull();
  });

  it('writes an update with a subject and no Reply or Note', () => {
    const onSubject = vi.fn();
    show(
      <Composer
        {...base}
        onMode={undefined}
        from={undefined}
        to={undefined}
        subject="The CSV export is live"
        subjectHint="Subject"
        onSubject={onSubject}
      />,
    );
    expect(screen.queryByText('Reply')).toBeNull();
    fireEvent.change(screen.getByPlaceholderText('Subject'), { target: { value: 'New' } });
    expect(onSubject).toHaveBeenCalledWith('New');
  });

  it('says it is sending, and cannot send again', () => {
    const onSend = vi.fn();
    show(<Composer {...base} status="sending" onSend={onSend} />);
    tap('Sending…');
    expect(onSend).not.toHaveBeenCalled();
  });

  it('says it was sent, and takes it back with undo', () => {
    const onUndo = vi.fn();
    show(<Composer {...base} status="sent" onUndo={onUndo} />);
    expect(screen.getByText('Sent.')).toBeTruthy();
    tap('Undo');
    expect(onUndo).toHaveBeenCalledOnce();
  });

  it('says why it failed, and Send is the one way to try again (INBOX-07)', () => {
    const onSend = vi.fn();
    show(<Composer {...base} status="failed" onSend={onSend} />);
    expect(screen.getByText("Couldn't send. Nothing went out.")).toBeTruthy();
    expect(screen.queryByText('Try again')).toBeNull();
    tap('Send');
    expect(onSend).toHaveBeenCalledOnce();
  });

  it('says it is offline, and keeps the words without sending', () => {
    const onSend = vi.fn();
    show(<Composer {...base} status="offline" onSend={onSend} />);
    expect(screen.getByText("You're offline.")).toBeTruthy();
    tap('Send');
    expect(onSend).not.toHaveBeenCalled();
  });
});

describe('the phone’s sheet and the new email’s open composer (look C)', () => {
  const more = { ...base.words, more: 'Add to your reply', close: 'Close', copies: 'Cc and Bcc' };

  it('docked on a phone: Reply and Note with From, then "+", the field and Send, then the checks', () => {
    const onAttach = vi.fn();
    const onLater = vi.fn();
    const onCopies = vi.fn();
    show(
      <Composer
        {...base}
        shape="sheet"
        to={undefined}
        attachments={[]}
        onAttach={onAttach}
        onLater={onLater}
        onCopies={onCopies}
        words={more}
      />,
    );
    expect(screen.getByText('Reply')).toBeTruthy();
    expect(screen.queryByText('Priya Nair')).toBeNull();
    expect(screen.getByText('All checks pass')).toBeTruthy();
    // A file and Send later wait behind "+", one tap each.
    expect(screen.queryByText('Add a file')).toBeNull();
    press('Add to your reply');
    tap('Add a file');
    expect(onAttach).toHaveBeenCalledOnce();
    fireEvent.click(screen.getAllByRole('button', { name: 'Add to your reply' })[0] as Element);
    tap('Send later');
    expect(onLater).toHaveBeenCalledOnce();
    tap('Cc and Bcc');
    expect(onCopies).toHaveBeenCalledOnce();
  });

  it('says whom it copies on the From line, and a note has no "+"', () => {
    const first = show(
      <Composer {...base} shape="sheet" onCopies={noop} copied="Cc Sam Okafor" words={more} />,
    );
    expect(screen.getByText('Cc Sam Okafor')).toBeTruthy();
    first.unmount();
    show(<Composer {...base} shape="sheet" mode="note" words={more} />);
    expect(screen.queryByRole('button', { name: 'Add to your reply' })).toBeNull();
  });

  it('open: the subject a line, the body, the signature, the plain line and Send at its foot', () => {
    const onSubject = vi.fn();
    const onSend = vi.fn();
    show(
      <Composer
        {...base}
        shape="open"
        onMode={undefined}
        subject=""
        subjectHint="Subject"
        onSubject={onSubject}
        signature="Signed: Maya · Lumen Notes"
        checksPlain
        onSend={onSend}
      />,
    );
    expect(screen.getByPlaceholderText('Subject')).toBeTruthy();
    expect(screen.getByText('Signed: Maya · Lumen Notes')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Subject'), { target: { value: 'Hello' } });
    expect(onSubject).toHaveBeenCalled();
    tap('Send');
    expect(onSend).toHaveBeenCalledOnce();
  });

  it('a question that sending waits on takes the foot’s place', () => {
    show(<Composer {...base} shape="open" ask={<>Send it anyway?</>} />);
    expect(screen.getByText('Send it anyway?')).toBeTruthy();
    expect(screen.queryByText('Send')).toBeNull();
  });
});

describe('the AI’s draft above the composer', () => {
  it('shows the draft, and lets her use it, edit it first or discard it', () => {
    const onUse = vi.fn();
    const onEdit = vi.fn();
    const onDismiss = vi.fn();
    show(
      <>
        <DraftCard
          state="ready"
          draft="Yes, Thursday works."
          why="From your calendar"
          primaryLabel="Use this draft"
          primaryKey="Tab"
          onPrimary={onUse}
          secondaryLabel="Edit first"
          onSecondary={onEdit}
          onDismiss={onDismiss}
          words={{
            title: 'Draft from the AI',
            drafting: 'Writing a draft…',
            unsure: 'Not sure.',
            edited: 'Edited',
            used: "It's in your reply.",
            sent: 'Sent.',
            undone: 'Undone.',
            undo: 'Undo',
            dismiss: 'Dismiss',
          }}
        />
        <Composer {...base} body="" />
      </>,
    );
    expect(screen.getByText('Yes, Thursday works.')).toBeTruthy();
    expect(screen.getByText('Tab')).toBeTruthy();
    tap('Use this draft');
    tap('Edit first');
    press('Dismiss');
    expect(onUse).toHaveBeenCalledOnce();
    expect(onEdit).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});

describe('ComposerShowcase', () => {
  it('shows every state, in English and in Spanish', () => {
    const first = show(<ComposerShowcase />);
    expect(screen.getByText('A note, only for the team')).toBeTruthy();
    first.unmount();
    show(<ComposerShowcase />, 'es');
    expect(screen.getByText('Una nota, solo para el equipo')).toBeTruthy();
  });
});
