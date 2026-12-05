import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { sesRecords } from '../../../../prototype/data/domain-records.ts';
import { seen } from '../../../../prototype/domain-store.ts';
import { domainScenes } from '../../../../prototype/scenes-domain.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { DomainView, type DomainViewProps } from './DomainView.tsx';
import { SizeProvider } from './size.tsx';

/** Render a view with the app's real words, at a phone's size. */
function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

/** A domain scene's props, as the prototype draws it. */
function scene(key: string): DomainViewProps {
  const found = domainScenes.find((s) => s.key === key);
  if (!found) throw new Error(`no scene ${key}`);
  return found.props as unknown as DomainViewProps;
}

/** Every copy button: a step of one record says "the", each of signing's three says which. */
const copies = () => screen.queryAllByRole('button', { name: /^Copy (the|name|value) / });

describe('your address in look C: one card of numbered steps (C-123, C-011, C-097)', () => {
  it('numbers each step, says no status before a check, and holds no label over a field', () => {
    show(<DomainView {...scene('sending-domain')} />);
    // SES's six records (C-097) as four steps: signing's three share one well (START-14).
    for (const n of ['1', '2', '3', '4']) expect(screen.getByText(n)).toBeTruthy();
    expect(screen.queryByText('5')).toBeNull();
    expect(screen.queryByText('Not checked')).toBeNull();
    expect(
      screen.getByText(
        'Add these 6 records where you manage lumennotes.example. Copy each one exactly.',
      ),
    ).toBeTruthy();
    expect(screen.getAllByText('Signs your emails as yours')).toHaveLength(1);
    for (const label of ['Type', 'Name', 'Value']) expect(screen.queryByText(label)).toBeNull();
    // Each record's name and value, each with its own copy button.
    expect(copies()).toHaveLength(12);
    expect(screen.getAllByText('TXT')).toHaveLength(2);
    expect(screen.getAllByText('CNAME')).toHaveLength(3);
    expect(screen.getByText('MX')).toBeTruthy();
    expect(screen.getByText('Check them')).toBeTruthy();
  });

  it('says "Waiting" for each step not all found, with no box', () => {
    show(<DomainView {...scene('domain-waiting')} />);
    // Only one signing record was seen: the step waits for the other two, its well still open.
    expect(screen.queryByText('Found')).toBeNull();
    expect(screen.getAllByText('Waiting')).toHaveLength(4);
    expect(copies()).toHaveLength(12);
    expect(screen.getByText("We haven't seen them yet")).toBeTruthy();
    expect(screen.getByText('Check again')).toBeTruthy();
  });

  it('says it is checking on each record not found yet', () => {
    show(<DomainView {...scene('domain-checking')} />);
    expect(screen.getAllByText('Checking')).toHaveLength(4);
  });

  it('leads with what to do now, names the wrong step, and says how much of it was found', () => {
    show(<DomainView {...scene('domain-wrong')} />);
    expect(screen.getByText('Not right')).toBeTruthy();
    // What to do now leads the card, in place of "Add these 6 records" (C-139).
    expect(screen.queryByText(/Add these 6 records/)).toBeNull();
    const lead = screen.getByText(
      'We found the other 5. Paste record 1 again where you manage lumennotes.example, exactly as it is.',
    );
    expect(
      lead.compareDocumentPosition(screen.getByText('Not right')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText('2 of 3 found')).toBeTruthy();
    expect(screen.getAllByText('Found')).toHaveLength(3);
    // Only the signing record that isn't right shows, by itself: the other two were found (C-139).
    expect(screen.getAllByText('CNAME')).toHaveLength(1);
    expect(screen.queryByText('a1sample._domainkey.lumennotes.example')).toBeNull();
    expect(screen.getByText('b2sample._domainkey.lumennotes.example')).toBeTruthy();
    expect(copies().map((b) => b.getAttribute('aria-label'))).toEqual([
      'Copy the name of record 1',
      'Copy the value of record 1',
    ]);
    expect(screen.getAllByText("One record isn't right yet")).toHaveLength(1);
    expect(
      screen.getByText(/enter only the first part of the name \(b2sample\._domainkey\)/),
    ).toBeTruthy();
  });

  it('when ready, shows every record found, where mail goes from, and each name (C-139)', () => {
    const onDone = vi.fn();
    show(<DomainView {...scene('domain-ready')} onDone={onDone} />);
    expect(screen.getAllByText('Found')).toHaveLength(4);
    expect(copies()).toHaveLength(0);
    expect(screen.getByText('Mail now goes from hello@lumennotes.example.')).toBeTruthy();
    expect(screen.getByText('Inboxes show each address with its name.')).toBeTruthy();
    // Every line on it: the shared ones carry the business's name; her own, hers.
    expect(screen.getAllByText('Lumen Notes')).toHaveLength(2);
    expect(screen.getByText('hello@lumennotes.example')).toBeTruthy();
    expect(screen.getByText('support@lumennotes.example')).toBeTruthy();
    expect(screen.getByText('Maya Torres')).toBeTruthy();
    expect(screen.getByText('maya@lumennotes.example')).toBeTruthy();
    expect(screen.queryByText('Remind me tomorrow')).toBeNull();
    fireEvent.click(screen.getByText('Done'));
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('asks for the name inside the same card before any record', () => {
    show(<DomainView {...scene('domain-name')} />);
    expect(screen.getByLabelText('Your domain')).toBeTruthy();
    expect(screen.getByText('Remind me tomorrow')).toBeTruthy();
  });

  it('turns the copied button into a check, with no toast over the page', () => {
    const onCopy = vi.fn();
    show(<DomainView {...scene('domain-copied')} onCopy={onCopy} />);
    // The scene's copied name shows its check; the rest still say Copy.
    expect(screen.queryByText('Copied')).toBeNull();
    const value = screen.getAllByRole('button', { name: 'Copy the value of record 2' })[0];
    if (!value) throw new Error('no copy button');
    fireEvent.click(value);
    expect(onCopy).toHaveBeenCalledWith('feedback-smtp.us-east-1.amazonses.com');
  });

  it("matches the store's fake DNS: the slow name's first look sees only the first record", () => {
    const first = [true, false, false, false, false, false];
    expect(sesRecords.map((r) => seen('waiting', r.id))).toEqual(first);
    expect(sesRecords.map((r) => seen('wrong', r.id))).toEqual([
      true,
      false,
      true,
      true,
      true,
      true,
    ]);
    expect(sesRecords.every((r) => seen('ready', r.id))).toBe(true);
    expect(sesRecords.some((r) => seen('records', r.id))).toBe(false);
  });

  it('with a mail server, says mail goes from its address and asks for no record (C-139)', () => {
    const onShare = vi.fn();
    show(<DomainView {...scene('domain-smtp')} onShare={onShare} />);
    expect(screen.getByText('Your mail goes from this server’s address')).toBeTruthy();
    expect(screen.getByText(/sends through smtp.mailhost.example, which sends only/)).toBeTruthy();
    // Nothing to add: no record, no copy button, no check, and never "Mail now goes from".
    expect(copies()).toHaveLength(0);
    expect(screen.queryByText('TXT')).toBeNull();
    expect(screen.queryByText('Check them')).toBeNull();
    expect(screen.queryByText(/Mail now goes from/)).toBeNull();
    expect(screen.queryByText(/help/)).toBeNull();
    fireEvent.click(screen.getByText('Send this to whoever runs Reach'));
    expect(onShare.mock.calls[0]?.[0]).toContain('Amazon SES');
    expect(onShare.mock.calls[0]?.[0]).toContain('hello@lumennotes.example');
  });

  it('says every status in Spanish too, with the number through Intl', () => {
    show(<DomainView {...scene('domain-wrong')} />, 'es');
    expect(screen.getByText('No está bien')).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getAllByText('Encontrado')).toHaveLength(3);
    expect(screen.getByText(/^Encontramos los otros 5\. Pega de nuevo el registro 1/)).toBeTruthy();
    expect(screen.getByText('2 de 3 encontrados')).toBeTruthy();
  });
});
