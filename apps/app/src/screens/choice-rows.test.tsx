import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ChoiceRowsShowcase } from '../../../../design/components/ChoiceRows.showcase.tsx';
import { ChoiceChips, ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

const options = [
  { id: 'two', label: '2 a week' },
  { id: 'four', label: '4 a week', sub: 'The most people expect.' },
];

describe('ChoiceRows (SYS-02)', () => {
  it('picks one with an ink radio, the chosen one checked', () => {
    const onSelect = vi.fn();
    show(
      <ChoiceRows label="Emails a week" options={options} selected="four" onSelect={onSelect} />,
    );
    expect(screen.getByRole('radiogroup', { name: 'Emails a week' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: '4 a week' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(screen.getByRole('radio', { name: '2 a week' }).getAttribute('aria-checked')).toBe(
      'false',
    );
    expect(screen.getByText('The most people expect.')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: '2 a week' }));
    expect(onSelect).toHaveBeenCalledWith('two');
  });

  it('opens a way in, its second line in its name, or does a one-tap choice at once', () => {
    const onSelect = vi.fn();
    const ways = [
      { id: 'sheet', label: 'A spreadsheet', sub: 'A CSV file.', icon: 'file-text' as const },
    ];
    const first = show(<ChoiceRows label="Ways" options={ways} tap="go" onSelect={onSelect} />);
    expect(screen.queryByRole('radio')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'A spreadsheet, A CSV file.' }));
    expect(onSelect).toHaveBeenCalledWith('sheet');
    first.unmount();
    show(<ChoiceRows label="Snooze" options={options} tap="do" />);
    expect(screen.queryByRole('radio')).toBeNull();
    // With nothing to tell, a tap is harmless.
    fireEvent.click(screen.getByRole('button', { name: '4 a week' }));
  });

  it('runs one-tap choices in two columns, each one line (INBOX-08)', () => {
    const onSelect = vi.fn();
    show(
      <ChoiceRows label="On a date" options={options} tap="do" columns={2} onSelect={onSelect} />,
    );
    expect(screen.getByRole('group', { name: 'On a date' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '4 a week' }));
    expect(onSelect).toHaveBeenCalledWith('four');
  });
});

describe('ChoiceChips (SEND-06)', () => {
  it('picks content as chips, the chosen one’s line under them', () => {
    const onSelect = vi.fn();
    const first = show(
      <ChoiceChips label="Which" options={options} selected="four" onSelect={onSelect} />,
    );
    expect(screen.getByRole('radio', { name: '4 a week' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(screen.getByText('The most people expect.')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: '2 a week' }));
    expect(onSelect).toHaveBeenCalledWith('two');
    first.unmount();
    show(<ChoiceChips label="On a date" options={options} tap="do" />);
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByText('The most people expect.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '2 a week' }));
  });

  it('shows every state, in English and in Spanish', () => {
    const first = show(<ChoiceRowsShowcase />);
    expect(screen.getByText('Choice rows and chips')).toBeTruthy();
    first.unmount();
    show(<ChoiceRowsShowcase />, 'es');
    expect(screen.getByText('Filas y chips para elegir')).toBeTruthy();
  });
});
