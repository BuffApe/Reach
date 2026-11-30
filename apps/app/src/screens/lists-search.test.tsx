import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConversationRow } from '../../../../design/components/ConversationRow.tsx';
import { SearchFieldShowcase } from '../../../../design/components/SearchField.showcase.tsx';
import { SearchField } from '../../../../design/components/SearchField.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { InboxPersonPane } from './InboxPersonPane.tsx';
import { InboxSection } from './InboxSection.tsx';
import { SizeProvider, SizeRoot, useSize, useWidth } from './size.tsx';

/**
 * The layout's room, measured (SYS-14, LIVE-05). The web reports `onLayout` through a
 * ResizeObserver, which jsdom lacks: this one hands every observed view the width set here.
 */
const room = vi.hoisted(() => ({ width: 0, observed: [] as Element[], fire: () => {} }));
vi.hoisted(() => {
  class Observer {
    constructor(callback: (entries: { target: Element }[]) => void) {
      room.fire = () => callback(room.observed.map((target) => ({ target })));
    }
    observe(node: Element) {
      room.observed.push(node);
    }
    unobserve() {}
    disconnect() {}
  }
  Object.assign(globalThis, { ResizeObserver: Observer });
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get: () => room.width,
  });
});

/** Every observed view now measures `width` px. */
async function measure(width: number) {
  room.width = width;
  await act(async () => {
    room.fire();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

afterEach(() => {
  room.observed = [];
  room.width = 0;
});

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

const noop = () => {};

function Probe() {
  return <Text>{`${useSize()} ${useWidth()}`}</Text>;
}

describe('SizeRoot', () => {
  it('lays out for the room the app has, not the window’s width (SYS-14)', async () => {
    show(
      <SizeRoot>
        <Probe />
      </SizeRoot>,
    );
    // Unmeasured, the window's width stands in.
    const before = screen.getByText(/^(phone|tablet|desktop) \d+$/).textContent;
    await measure(1300);
    expect(screen.getByText('desktop 1300')).toBeTruthy();
    await measure(700);
    expect(screen.getByText('phone 700')).toBeTruthy();
    // Unmeasured (hidden), the window stands in again.
    await measure(0);
    expect(screen.getByText(before ?? '')).toBeTruthy();
  });

  it('keeps a size a screen fixes', async () => {
    show(
      <SizeProvider size="phone">
        <SizeRoot>
          <Probe />
        </SizeRoot>
      </SizeProvider>,
    );
    await measure(1500);
    expect(screen.getByText('phone 1500')).toBeTruthy();
  });

  it('puts the person beside the thread only from 1440 px of the app’s own width', async () => {
    show(
      <SizeProvider size="desktop">
        <SizeRoot>
          <InboxSection
            list={<Text>the list</Text>}
            detail={<Text>the thread</Text>}
            person={<Text>the person</Text>}
            onUndo={noop}
            onToastGone={noop}
          />
        </SizeRoot>
      </SizeProvider>,
    );
    await measure(1300);
    expect(screen.queryByText('the person')).toBeNull();
    await measure(1440);
    expect(screen.getByText('the person')).toBeTruthy();
  });
});

describe('ConversationRow, short of room (LIVE-05)', () => {
  const row = {
    name: 'Tomas Rivera',
    kind: 'Customer',
    subject: 'Team plan for 8 people?',
    snippet: 'We are a small studio.',
    lead: 'No reply since Monday.',
    leadGlyph: 'bell' as const,
    time: 'Mon',
    density: 'phone' as const,
  };
  const hidden = (text: string) => screen.getByText(text).closest('[aria-hidden="true"]') !== null;

  it('drops the kind before the name is cut, and words after a lead that would be a letter', async () => {
    show(<ConversationRow {...row} onPress={noop} />);
    expect(hidden('Customer')).toBe(false);
    await measure(30);
    expect(hidden('Customer')).toBe(true);
    expect(hidden(row.snippet)).toBe(true);
    expect(hidden('Tomas Rivera')).toBe(false);
    expect(hidden(row.lead)).toBe(false);
    await measure(120);
    expect(hidden('Customer')).toBe(false);
    expect(hidden(row.snippet)).toBe(false);
  });

  it('keeps the words whole with no lead, however narrow', async () => {
    const { lead: _, ...plain } = row;
    show(<ConversationRow {...plain} />);
    await measure(10);
    expect(hidden(row.subject)).toBe(false);
  });
});

describe('SearchField', () => {
  it('is a field with no label over it: the label is read aloud, the hint shows (SYS-16)', () => {
    const onChange = vi.fn();
    const onSubmit = vi.fn();
    show(
      <SearchField
        label="Search people"
        hint="A name or an email"
        value=""
        onChange={onChange}
        onSubmit={onSubmit}
      />,
    );
    const field = screen.getByPlaceholderText('A name or an email');
    expect(screen.getByLabelText('Search people')).toBe(field);
    fireEvent.change(field, { target: { value: 'Priya' } });
    expect(onChange).toHaveBeenCalledWith('Priya');
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalled();
  });

  it('shows its label as the hint when it has none, in the box on a computer', () => {
    show(<SearchField label="Name or email" value="" onChange={noop} shape="box" autoFocus />);
    expect(screen.getByPlaceholderText('Name or email')).toBeTruthy();
  });

  it('opens search elsewhere when it is a way in', () => {
    const onPress = vi.fn();
    show(<SearchField label="Search" hint="Search in plain words" onPress={onPress} />);
    fireEvent.click(screen.getByRole('search', { name: 'Search' }));
    expect(onPress).toHaveBeenCalledOnce();
  });

  it('shows every state, in English and in Spanish', () => {
    const first = show(<SearchFieldShowcase />);
    expect(screen.getByText('Search field')).toBeTruthy();
    expect(screen.getByDisplayValue('Priya')).toBeTruthy();
    first.unmount();
    show(<SearchFieldShowcase />, 'es');
    expect(screen.getByText('Campo de búsqueda')).toBeTruthy();
  });
});

describe('InboxPersonPane', () => {
  const person = { name: 'Priya Nair', first: 'Priya', email: 'priya@example.com' };

  it('offers Email beside Note, each turning the composer (INBOX-17)', () => {
    const onNote = vi.fn();
    const onEmail = vi.fn();
    show(<InboxPersonPane person={person} onNote={onNote} onEmail={onEmail} />);
    fireEvent.click(screen.getByRole('button', { name: 'Email' }));
    expect(onEmail).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Note' }));
    expect(onNote).toHaveBeenCalledOnce();
  });

  it('leaves Email out with no way to write', () => {
    show(<InboxPersonPane person={person} onNote={noop} />);
    expect(screen.queryByRole('button', { name: 'Email' })).toBeNull();
  });
});
