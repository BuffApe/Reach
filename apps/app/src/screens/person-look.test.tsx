import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { faceSet } from '../../../../design/components/Face.tsx';
import { PEOPLE } from '../../../../prototype/data/facts.ts';
import { hueFor } from '../../../../prototype/data/people.ts';
import { priyaId } from '../../../../prototype/scenes-list.ts';
import { peopleScenes } from '../../../../prototype/scenes-people.ts';
import { shellScenes } from '../../../../prototype/scenes-shell.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { PeopleView, type PeopleViewProps } from './PeopleView.tsx';
import { PersonView, type PersonViewProps } from './PersonView.tsx';
import { type Size, SizeProvider } from './size.tsx';

/** Render a view with the app's real words, at a size. */
function show(ui: ReactNode, size: Size = 'phone', locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};

const people: PeopleViewProps = {
  total: '300',
  agreed: '287',
  rows: [
    {
      id: 'p1',
      name: 'Priya Nair',
      hue: 280,
      tags: 'beta user',
      consent: 'agreed',
      consentLabel: 'Agreed',
    },
    {
      id: 'p2',
      name: 'Tomas Rivera',
      tags: 'beta user',
      consent: 'waiting',
      consentLabel: "Hasn't answered",
    },
  ],
  search: '',
  tag: 'all',
  tags: [{ id: 'all', label: 'Everyone' }],
  onSearch: noop,
  onTag: noop,
  onOpen: noop,
  onImport: noop,
  onConsent: noop,
};

/** The row that opens this person. */
const rowOf = (name: string) => screen.getByRole('button', { name: new RegExp(name) });

describe('People in look C', () => {
  it('leads every row with a face, 72 px tall on a phone', () => {
    show(<PeopleView {...people} />);
    for (const name of ['Priya Nair', 'Tomas Rivera']) {
      expect(within(rowOf(name)).getByRole('img', { name })).toBeTruthy();
      expect(rowOf(name).getAttribute('style')).toContain('min-height: 72px');
    }
  });

  it('draws 58 px rows beside the person on a computer, and marks the one open', () => {
    show(<PeopleView {...people} chosen="p1" />, 'desktop');
    expect(rowOf('Priya Nair').getAttribute('style')).toContain('min-height: 58px');
    // The open one is filled; the others are not.
    const fill = (name: string) =>
      /background-color:\s*([^;]+)/.exec(rowOf(name).getAttribute('style') ?? '')?.[1];
    expect(fill('Priya Nair')).toBeTruthy();
    expect(fill('Priya Nair')).not.toBe(fill('Tomas Rivera'));
  });

  it('says what each said about email once per row, as a word, only when it isn’t a yes', () => {
    show(<PeopleView {...people} />);
    // A yes is the header's count (START-13, PEOPLE-24): the row keeps its kind and tags whole.
    expect(within(rowOf('Priya Nair')).queryByText('Agreed')).toBeNull();
    expect(within(rowOf('Tomas Rivera')).getAllByText("Hasn't answered")).toHaveLength(1);
  });

  it('holds the summary 4 px under the large title, and counts once on a computer', () => {
    const phone = show(<PeopleView {...people} />);
    expect(screen.getByText('300 people · 287 agreed to email')).toBeTruthy();
    phone.unmount();
    show(<PeopleView {...people} />, 'desktop');
    // The pane's head counts everyone; its line says only who agreed (PEOPLE-24).
    expect(screen.getByText('287 agreed to email')).toBeTruthy();
  });

  it('draws the chosen chip in ink, and the rest quiet', () => {
    show(
      <PeopleView
        {...people}
        tags={[...people.tags, { id: 'kind:customer', label: 'Customers' }]}
      />,
    );
    const fill = (words: string) =>
      /background-color:\s*([^;]+)/.exec(
        (screen.getByText(words).parentElement as HTMLElement).getAttribute('style') ?? '',
      )?.[1];
    expect(fill('Everyone')).toBeTruthy();
    expect(fill('Everyone')).not.toBe(fill('Customers'));
  });

  it('opens Topics from the quiet word at the end of the summary', () => {
    const onTopics = vi.fn();
    show(<PeopleView {...people} onTopics={onTopics} />);
    fireEvent.click(screen.getByText('Topics'));
    expect(onTopics).toHaveBeenCalledOnce();
  });
});

const person: PersonViewProps = {
  name: 'Priya Nair',
  hue: 280,
  email: 'priya.nair@example.com',
  phone: '+1 415 555 0114',
  tags: ['beta user'],
  origin: 'Brought in from beta-users.csv',
  zone: 'Pacific Time',
  zoneFrom: 'From your file',
  consent: [],
  grid: {
    channels: [
      { id: 'email', label: 'Email' },
      { id: 'text', label: 'Texts' },
    ],
    rows: [
      {
        topic: 'newsletter',
        label: 'Newsletter',
        cells: [
          {
            channel: 'Email',
            state: 'agreed',
            label: 'Agreed',
            source: 'Yes in your import file, Nov 15, 2026',
          },
          { channel: 'Texts', state: 'unknown', label: "Hasn't answered" },
        ],
      },
      {
        topic: 'offers',
        label: 'Offers',
        cells: [
          { channel: 'Email', state: 'unknown', label: "Hasn't answered" },
          { channel: 'Texts', state: 'unknown', label: "Hasn't answered" },
        ],
      },
    ],
    askLabel: 'Ask',
  },
  onBack: noop,
  onMerge: noop,
  onUndoMerge: noop,
};

/** Every font size drawn, largest first, with the words it draws. */
function sizes(container: HTMLElement): { px: number; text: string }[] {
  return [...container.querySelectorAll<HTMLElement>('[style*="font-size"]')]
    .map((el) => ({
      px: Number(/font-size:\s*([\d.]+)px/.exec(el.getAttribute('style') ?? '')?.[1] ?? 0),
      text: el.textContent ?? '',
    }))
    .sort((a, b) => b.px - a.px);
}

describe('A person in look C', () => {
  it('goes back to People, by name', () => {
    const onBack = vi.fn();
    show(<PersonView {...person} onBack={onBack} />);
    expect(screen.getByLabelText('Back to People')).toBeTruthy();
    fireEvent.click(screen.getByText('People'));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('puts the name above everything else: no words on the page are larger', () => {
    const { container } = show(<PersonView {...person} />);
    const [largest, ...rest] = sizes(container);
    expect(largest?.text).toBe('Priya Nair');
    expect(rest.every((s) => s.px < (largest?.px ?? 0) || s.text === 'Priya Nair')).toBe(true);
  });

  it('shows what they are and how to reach them under the name, with their face', () => {
    show(<PersonView {...person} />);
    expect(screen.getByRole('img', { name: 'Priya Nair' })).toBeTruthy();
    expect(screen.getByText('beta user')).toBeTruthy();
    expect(screen.getByText('priya.nair@example.com')).toBeTruthy();
    expect(screen.getByText('+1 415 555 0114')).toBeTruthy();
  });

  it('holds consent in one card of topics by channel, each a word with where and when', () => {
    show(<PersonView {...person} />);
    expect(screen.getAllByText('Agreed to')).toHaveLength(1);
    expect(screen.getByText('Texts')).toBeTruthy();
    expect(screen.getByText('Agreed')).toBeTruthy();
    expect(screen.getByText('Yes in your import file, Nov 15, 2026')).toBeTruthy();
    expect(screen.getAllByText("Hasn't answered")).toHaveLength(3);
  });

  it('offers Ask as a quiet word where email has no answer, and not on texts', () => {
    const onAsk = vi.fn();
    show(
      <PersonView
        {...person}
        grid={{ ...(person.grid as NonNullable<PersonViewProps['grid']>), onAsk }}
      />,
    );
    expect(screen.getAllByText('Ask')).toHaveLength(1);
    fireEvent.click(screen.getByText('Ask'));
    expect(onAsk).toHaveBeenCalledWith('offers', 'Email');
  });

  it('shows Email and Note only where they lead somewhere', () => {
    const onEmail = vi.fn();
    const onNote = vi.fn();
    const first = show(<PersonView {...person} onEmail={onEmail} onNote={onNote} />);
    fireEvent.click(screen.getByRole('button', { name: 'Email' }));
    fireEvent.click(screen.getByRole('button', { name: 'Note' }));
    expect(onEmail).toHaveBeenCalledOnce();
    expect(onNote).toHaveBeenCalledOnce();
    first.unmount();
    show(<PersonView {...person} />);
    expect(screen.queryByRole('button', { name: 'Note' })).toBeNull();
  });

  it('keeps the facts: their time zone and where we got it, and where they came from', () => {
    show(<PersonView {...person} />);
    expect(screen.getByText('Pacific Time')).toBeTruthy();
    expect(screen.getByText('From your file')).toBeTruthy();
    expect(screen.getByText('Brought in from beta-users.csv')).toBeTruthy();
  });

  it('says it in Spanish too', () => {
    show(<PersonView {...person} />, 'phone', 'es');
    expect(screen.getByText('Personas')).toBeTruthy();
    expect(screen.getByText('Lo que aceptó')).toBeTruthy();
  });

  it('says a stop from everything once, above the grid, and each cell is a dash with its word', () => {
    const stop = {
      state: 'stopped' as const,
      label: 'Stopped',
      source: 'Unsubscribe page · Nov 19',
    };
    const grid = person.grid as NonNullable<PersonViewProps['grid']>;
    show(
      <PersonView
        {...person}
        grid={{
          ...grid,
          rows: grid.rows.map((row) => ({
            ...row,
            cells: row.cells.map((c) => ({ ...c, ...stop })),
          })),
        }}
      />,
    );
    expect(screen.getAllByText('Asked us to stop')).toHaveLength(1);
    expect(screen.getAllByText('Unsubscribe page · Nov 19')).toHaveLength(1);
    // PEOPLE-22: never a bare dash; each cell says "Stopped", with no source of its own.
    expect(screen.getAllByText('Stopped').length).toBe(grid.rows.length * grid.channels.length);
    expect(screen.queryByText('Ask')).toBeNull();
  });

  it('offers a record that may be the same person as a row: its face, its address, and Merge', () => {
    const onMerge = vi.fn();
    show(
      <PersonView
        {...person}
        mergeWith="P. Nair, pnair@example.net"
        mergeName="P. Nair"
        mergeEmail="pnair@example.net"
        onMerge={onMerge}
      />,
    );
    expect(screen.getByText('This may be the same person')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'P. Nair' })).toBeTruthy();
    expect(screen.getByText('pnair@example.net')).toBeTruthy();
    fireEvent.click(screen.getByText('Merge them'));
    expect(onMerge).toHaveBeenCalledOnce();
  });
});

describe('People on a tablet or computer is the desk', () => {
  it('heads the list pane with the count, and keeps Bring in people beside the search, with no bar', () => {
    const onImport = vi.fn();
    show(<PeopleView {...people} onImport={onImport} />, 'desktop');
    expect(screen.getByText('Your people')).toBeTruthy();
    expect(screen.getByText('300')).toBeTruthy();
    const bring = screen.getAllByRole('button', { name: 'Bring in people' });
    expect(bring).toHaveLength(1);
    fireEvent.click(bring[0] as HTMLElement);
    expect(onImport).toHaveBeenCalledOnce();
  });

  it('draws the person in the pane beside the list, with no back', () => {
    show(<PersonView {...person} onBack={undefined} />, 'tablet');
    expect(screen.getByText('Priya Nair')).toBeTruthy();
    expect(screen.queryByLabelText('Back to People')).toBeNull();
  });

  it('lands a person opened on a computer in the desk, with their row chosen', () => {
    for (const key of ['desktop-person-topics', 'tablet-person-topics', 'desktop-people-one']) {
      const scene = [...peopleScenes, ...shellScenes].find((s) => s.key === key);
      expect(scene?.view, key).toBe('ShellPeopleView');
      expect((scene?.props as { chosen?: string } | undefined)?.chosen, key).toBe(priyaId);
    }
  });

  it('lists everyone the count says, named people first, so any of them can be found', () => {
    for (const key of [
      'contacts-and-merge',
      'people-with-topics',
      'desktop-people-one',
      'desktop-people-none',
      'tablet-people-one',
    ]) {
      const scene = [...peopleScenes, ...shellScenes].find((s) => s.key === key);
      const rows = (scene?.props as { rows?: { name: string }[] } | undefined)?.rows ?? [];
      expect(rows, key).toHaveLength(PEOPLE.total);
      expect(rows[0]?.name, key).toBe('Priya Nair');
      expect(
        rows.some((r) => r.name === 'Ana Ruiz'),
        key,
      ).toBe(true);
    }
  });
});

/** Every object in a scene's props, to look for faces. */
function each(value: unknown, visit: (o: Record<string, unknown>) => void): void {
  if (Array.isArray(value)) for (const v of value) each(v, visit);
  else if (value && typeof value === 'object') {
    visit(value as Record<string, unknown>);
    for (const v of Object.values(value)) each(v, visit);
  }
}

describe('one hue per person', () => {
  const scenes = [...peopleScenes, ...shellScenes];

  it('keeps Priya lilac, as the comp and the parts draw her', () => {
    expect(faceSet(hueFor('Priya Nair') ?? 0)).toBe(faceSet(270));
  });

  it("gives a person's face their one hue on every people and person scene", () => {
    for (const key of [
      'person',
      'person-topics',
      'desktop-person-topics',
      'desktop-people-one',
      'contacts-and-merge',
    ]) {
      const scene = scenes.find((s) => s.key === key);
      const hues: unknown[] = [];
      each(scene?.props, (o) => {
        if (o.name === 'Priya Nair') hues.push(o.hue);
      });
      expect(hues.length, key).toBeGreaterThan(0);
      expect(new Set(hues), key).toEqual(new Set([hueFor('Priya Nair')]));
    }
  });

  it('never gives a named person two hues', () => {
    const seen = new Map<string, Set<number>>();
    for (const s of scenes) {
      each(s.props, (o) => {
        if (typeof o.name !== 'string' || typeof o.hue !== 'number') return;
        // Her people's hues come from the sample's one map; the team's (Maya) from their own record.
        const own = hueFor(o.name);
        if (own !== undefined) expect(o.hue, `${s.key} ${o.name}`).toBe(own);
        seen.set(o.name, (seen.get(o.name) ?? new Set()).add(o.hue));
      });
    }
    for (const [name, hues] of seen) expect(hues.size, name).toBe(1);
  });
});
