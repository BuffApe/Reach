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

  it('names the wrong step by its number, in its place, with what to type', () => {
    show(<DomainView {...scene('domain-wrong')} />);
    expect(screen.getByText('Not right')).toBeTruthy();
    expect(screen.getAllByText('Found')).toHaveLength(3);
    expect(screen.getByText("One record isn't right yet")).toBeTruthy();
    expect(
      screen.getByText(
        'We found the others, but not record 1 as written. Paste it again, exactly as it is.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(/enter only the first part of the name \(b2sample\._domainkey\)/),
    ).toBeTruthy();
  });

  it('when ready, shows every record found and where her emails come from', () => {
    const onDone = vi.fn();
    show(<DomainView {...scene('domain-ready')} onDone={onDone} />);
    expect(screen.getAllByText('Found')).toHaveLength(4);
    expect(copies()).toHaveLength(0);
    expect(screen.getByText('Done, your domain is ready.')).toBeTruthy();
    expect(screen.getByText('Your emails now come from maya@lumennotes.example.')).toBeTruthy();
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

  it('with a mail server that gives no records, says where they are and checks SPF and DMARC', () => {
    const onShare = vi.fn();
    show(<DomainView {...scene('domain-smtp')} onShare={onShare} />);
    // Two lines that say where the records are and which two we check (START-24).
    expect(
      screen.getByText(
        "Add the records from smtp.mailhost.example's help where you manage lumennotes.example. We check these two:",
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Not checked')).toBeNull();
    expect(
      screen.getByText("Your provider's own, from its help pages. It starts with v=spf1."),
    ).toBeTruthy();
    // Its SPF value is the provider's: only its name can be copied; DMARC's name and value can.
    expect(copies()).toHaveLength(3);
    expect(screen.queryByRole('button', { name: 'Copy the value of record 1' })).toBeNull();
    fireEvent.click(screen.getByText('Send these to someone'));
    expect(onShare.mock.calls[0]?.[0]).toContain('these 2 records');
    expect(onShare.mock.calls[0]?.[0]).toContain('It starts with v=spf1.');
  });

  it("checks the mail server's two on the same fake DNS", () => {
    expect(seen('waiting', 'spf', 'smtp')).toBe(true);
    expect(seen('waiting', 'dmarc', 'smtp')).toBe(false);
    expect(seen('wrong', 'dmarc', 'smtp')).toBe(false);
    show(<DomainView {...scene('domain-smtp-waiting')} />);
    expect(screen.getAllByText('Found')).toHaveLength(1);
    expect(screen.getAllByText('Waiting')).toHaveLength(1);
  });

  it('says every status in Spanish too, with the number through Intl', () => {
    show(<DomainView {...scene('domain-wrong')} />, 'es');
    expect(screen.getByText('No está bien')).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getAllByText('Encontrado')).toHaveLength(3);
    expect(screen.getByText(/no el registro 1 tal como está escrito/)).toBeTruthy();
  });
});
