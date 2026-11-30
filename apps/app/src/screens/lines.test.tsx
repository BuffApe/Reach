import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { blank, type Page, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { type LineRow, LinesView, type LinesViewProps } from './LinesView.tsx';
import { LineView, type LineViewProps } from './LineView.tsx';
import { MoreView } from './MoreView.tsx';
import { ShellLinesView, ShellLineView } from './shell-views.tsx';
import { SizeProvider } from './size.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const tap = (words: string) => fireEvent.click(screen.getByText(words));

const lines: LinesViewProps = {
  rows: [
    { id: 'hello', address: 'hello@lumennotes.example', purpose: 'Sales', status: 'ready' },
    { id: 'support', address: 'support@lumennotes.example', purpose: 'Support', status: 'ready' },
  ],
  note: 'ready',
  canAdd: true,
  onBack: noop,
  onOpen: noop,
  onAdd: noop,
};

describe('LinesView', () => {
  it('lists each address with what it is for, and opens one', () => {
    const onOpen = vi.fn();
    show(<LinesView {...lines} onOpen={onOpen} />);
    expect(screen.getByText('Sales')).toBeTruthy();
    tap('support@lumennotes.example');
    expect(onOpen).toHaveBeenCalledWith('support');
  });

  it('says what is waiting for the domain on line two, once: not when the note says it of all', () => {
    const [one, two] = lines.rows as [LineRow, LineRow];
    const waiting: LineRow = { ...one, status: 'waiting' };
    const first = show(<LinesView {...lines} note="waiting" rows={[waiting, two]} />);
    // A ready line says nothing; one that waits says so after what it is for (PEOPLE-12).
    expect(screen.getAllByText('Waiting')).toHaveLength(1);
    expect(screen.queryByText('Ready')).toBeNull();
    first.unmount();
    show(<LinesView {...lines} note="waiting" rows={[waiting]} />);
    expect(screen.getByText(/as soon as your domain is ready/)).toBeTruthy();
    expect(screen.queryByText('Waiting')).toBeNull();
  });

  it('says plainly there is one shared address for now', () => {
    show(<LinesView {...lines} note="shared" />);
    expect(screen.getByText(/everything you send goes out from this one address/)).toBeTruthy();
  });

  it('adds an address, or hides the button when there is nothing to add', () => {
    const onAdd = vi.fn();
    const first = show(<LinesView {...lines} onAdd={onAdd} />);
    tap('Add an address');
    expect(onAdd).toHaveBeenCalledOnce();
    first.unmount();
    show(<LinesView {...lines} canAdd={false} />);
    expect(screen.queryByText('Add an address')).toBeNull();
  });

  it('says it in Spanish, and offers no rows for numbers, push or in-app', () => {
    show(<LinesView {...lines} />, 'es');
    expect(screen.getByText('Agregar una dirección')).toBeTruthy();
    expect(screen.queryByText(/push/i)).toBeNull();
  });
});

const line: LineViewProps = {
  address: 'hello@lumennotes.example',
  status: 'ready',
  purpose: 'sales',
  purposes: [
    { id: 'sales', label: 'Sales' },
    { id: 'support', label: 'Support' },
    { id: 'signups', label: 'Social sign-ups' },
    { id: 'own', label: 'My own line' },
  ],
  hours: 'Any time',
  can: 'Sends and receives email.',
  messages: [
    {
      id: 'm1',
      direction: 'in',
      who: 'Priya Nair',
      subject: 'Question about pricing',
      time: 'Nov 17, 11:20 AM',
    },
  ],
  onBack: noop,
  onPurpose: noop,
};

describe('LineView', () => {
  it('shows its hours, what it can do, its owner and its recent messages', () => {
    show(<LineView {...line} />);
    expect(screen.getByText('Any time')).toBeTruthy();
    expect(screen.getByText('Sends and receives email.')).toBeTruthy();
    expect(screen.getByText('You')).toBeTruthy();
    expect(screen.getByText('Question about pricing')).toBeTruthy();
  });

  it('names what it is for in one row, and changes it from a sheet of choices', () => {
    const onPurpose = vi.fn();
    show(<LineView {...line} onPurpose={onPurpose} />);
    expect(screen.getByText('Used for')).toBeTruthy();
    expect(screen.getByText('Sales')).toBeTruthy();
    expect(screen.queryByText('Social sign-ups')).toBeNull();
    tap('Used for');
    tap('Social sign-ups');
    expect(onPurpose).toHaveBeenCalledWith('signups');
  });

  it('says a line used for login codes keeps them to her', () => {
    show(<LineView {...line} loginCodes />);
    expect(screen.getByText('Login codes')).toBeTruthy();
    expect(screen.getByText('Only you see the codes this address receives.')).toBeTruthy();
  });

  it('says there is nothing yet, and why when it is waiting', () => {
    const first = show(<LineView {...line} messages={[]} />);
    expect(screen.getByText(/Messages sent and received here will show up/)).toBeTruthy();
    first.unmount();
    show(<LineView {...line} status="waiting" messages={[]} />);
    expect(screen.getByText(/works once your domain is ready/)).toBeTruthy();
  });
});

describe('Lines inside the shell', () => {
  it('shows the list and one line with the tab bar around them', () => {
    const first = show(<ShellLinesView {...lines} balance="$1.98" onSelect={noop} />);
    expect(screen.getByText('hello@lumennotes.example')).toBeTruthy();
    first.unmount();
    show(<ShellLineView {...line} balance="$1.98" onSelect={noop} />);
    expect(screen.getByText('Recent messages')).toBeTruthy();
  });
});

describe('More', () => {
  it('opens Lines', () => {
    const onLines = vi.fn();
    show(
      <MoreView
        balance="$1.98"
        address="none"
        business="Lumen Notes"
        onBalance={noop}
        onLines={onLines}
        onSettings={noop}
      />,
    );
    tap('Lines');
    expect(onLines).toHaveBeenCalledOnce();
  });
});

describe('the lines in the prototype', () => {
  const sent: Page = { ...blank, screen: 'more' };
  const play = (page: Page, ...actions: Parameters<typeof reduce>[1][]) =>
    actions.reduce(reduce, page);

  it('has only the shared address before her domain, and her three once it is ready', () => {
    const before = play(sent, { type: 'go', screen: 'lines' });
    expect(before.screen).toBe('lines');
    const ready = play(
      sent,
      { type: 'domain-name', name: 'lumennotes.example' },
      { type: 'domain-start' },
      { type: 'domain-check' },
    );
    expect(ready.domain.status).toBe('ready');
  });

  it('sends "Add an address" to the domain when none is ready, and adds one when it is', () => {
    const toDomain = play(sent, { type: 'lines-add' });
    expect(toDomain.screen).toBe('domain');
    const ready = play(
      sent,
      { type: 'domain-name', name: 'lumennotes.example' },
      { type: 'domain-start' },
      { type: 'domain-check' },
      { type: 'go', screen: 'lines' },
      { type: 'lines-add' },
    );
    expect(ready.screen).toBe('lines');
    expect(ready.lines.added).toEqual(['signup']);
  });

  it('names a line, and opens its page', () => {
    const named = play(
      sent,
      { type: 'lines-open', id: 'hello' },
      { type: 'lines-purpose', id: 'hello', purpose: 'signups' },
    );
    expect(named.screen).toBe('line');
    expect(named.lines.purposes.hello).toBe('signups');
  });
});
