import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import { type ReactNode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SelectableListShowcase } from '../../../../design/components/SelectableList.showcase.tsx';
import {
  SelectableList,
  type SelectableListProps,
  SelectionBar,
  selectionBarOf,
} from '../../../../design/components/SelectableList.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

const noop = () => {};
const items = ['a', 'b', 'c', 'd'].map((id) => ({
  id,
  label: `Row ${id}`,
  content: <span>{`Content ${id}`}</span>,
}));

const base: SelectableListProps = {
  items,
  selected: [],
  onSelect: noop,
  actions: [{ id: 'archive', label: 'Archive' }],
  onAction: noop,
  countLabel: (count) => `${count} selected`,
  selectAllLabel: 'Select all',
  clearLabel: 'Clear selection',
  words: {
    loading: 'One moment',
    loadingBody: 'Getting your list.',
    emptyTitle: 'Nothing here yet',
    emptyBody: 'Nothing to list.',
    errorTitle: "Couldn't load the list",
    errorBody: 'Try again.',
    retry: 'Try again',
  },
};

/** The list with its selection kept, as a screen would. */
function Kept(p: Partial<SelectableListProps>) {
  const [selected, setSelected] = useState<string[]>([]);
  return <SelectableList {...base} {...p} selected={selected} onSelect={setSelected} />;
}

const row = (id: string) => screen.getByRole('button', { name: `Row ${id}` });
const check = (id: string) => screen.getByRole('checkbox', { name: `Row ${id}` });

describe('SelectableList', () => {
  it('opens a row with a tap when nothing is selected', () => {
    const onOpen = vi.fn();
    show(<SelectableList {...base} onOpen={onOpen} />);
    fireEvent.click(row('a'));
    expect(onOpen).toHaveBeenCalledWith('a');
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('shows a checkbox on every row on a computer, and selects with it', () => {
    show(<Kept checks />);
    fireEvent.click(check('b'));
    expect(screen.getByText('1 selected')).toBeTruthy();
    expect(check('b').getAttribute('aria-checked')).toBe('true');
  });

  it('once something is selected on a phone, a tap on a row selects it instead of opening', () => {
    const onOpen = vi.fn();
    const onSelect = vi.fn();
    show(<SelectableList {...base} selected={['a']} onSelect={onSelect} onOpen={onOpen} />);
    fireEvent.click(row('b'));
    expect(onSelect).toHaveBeenCalledWith(['a', 'b']);
    expect(onOpen).not.toHaveBeenCalled();
    expect(check('a')).toBeTruthy();
  });

  it('selects a range with shift', () => {
    show(<Kept checks />);
    fireEvent.click(check('a'));
    fireEvent.click(check('c'), { shiftKey: true });
    expect(screen.getByText('3 selected')).toBeTruthy();
  });

  it('selects all, and lets go', () => {
    show(<Kept checks />);
    fireEvent.click(check('a'));
    fireEvent.click(screen.getByText('Select all'));
    expect(screen.getByText('4 selected')).toBeTruthy();
    expect(screen.queryByText('Select all')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(screen.queryByText('4 selected')).toBeNull();
  });

  it('gives the actions the selection', () => {
    const onAction = vi.fn();
    show(<Kept checks onAction={onAction} />);
    fireEvent.click(check('a'));
    fireEvent.click(check('d'));
    fireEvent.click(screen.getByText('Archive'));
    expect(onAction).toHaveBeenCalledWith('archive', ['a', 'd']);
  });

  it('says it is loading, empty, or did not load, and retries', () => {
    const onRetry = vi.fn();
    const first = show(<SelectableList {...base} status="loading" />);
    expect(screen.getByText('One moment')).toBeTruthy();
    first.unmount();
    const second = show(<SelectableList {...base} status="empty" />);
    expect(screen.getByText('Nothing here yet')).toBeTruthy();
    second.unmount();
    show(<SelectableList {...base} status="error" onRetry={onRetry} />);
    fireEvent.click(screen.getByText('Try again', { selector: '*' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('docks its bar on a phone: the list draws none, and the screen’s bar acts', () => {
    const onAction = vi.fn();
    const onSelect = vi.fn();
    const docked: SelectableListProps = {
      ...base,
      barAt: 'docked',
      selected: ['a', 'b'],
      onAction,
      onSelect,
    };
    const first = show(<SelectableList {...docked} />);
    expect(screen.queryByText('2 selected')).toBeNull();
    first.unmount();
    show(<SelectionBar {...selectionBarOf(docked)} />);
    expect(screen.getByText('2 selected')).toBeTruthy();
    fireEvent.click(screen.getByText('Archive'));
    expect(onAction).toHaveBeenCalledWith('archive', ['a', 'b']);
    fireEvent.click(screen.getByText('Select all'));
    expect(onSelect).toHaveBeenCalledWith(['a', 'b', 'c', 'd']);
    fireEvent.click(screen.getByLabelText('Clear selection'));
    expect(onSelect).toHaveBeenCalledWith([]);
  });

  it('says empty when it has no rows', () => {
    show(<SelectableList {...base} items={[]} />);
    expect(screen.getByText('Nothing here yet')).toBeTruthy();
  });
});

describe('SelectableList, the face as the checkbox (SYS-12)', () => {
  /** A row that says whether its face has given way to the checkbox. */
  const faced = ['a', 'b'].map((id) => ({
    id,
    label: `Row ${id}`,
    content: (check: boolean) => <span>{`${check ? 'box' : 'face'} ${id}`}</span>,
  }));
  const drawn = (id: string) => check(id).querySelector('div');

  it('shows faces at rest, and a row’s checkbox on hover or focus', () => {
    show(<Kept items={faced} checks="face" faceLane={56} />);
    expect(screen.getByText('face a')).toBeTruthy();
    expect(drawn('a')).toBeNull();
    fireEvent.pointerEnter(row('a'));
    expect(screen.getByText('box a')).toBeTruthy();
    expect(screen.getByText('face b')).toBeTruthy();
    fireEvent.pointerLeave(row('a'));
    expect(screen.getByText('face a')).toBeTruthy();
    fireEvent.pointerEnter(check('b'));
    expect(screen.getByText('box b')).toBeTruthy();
    fireEvent.pointerLeave(check('b'));
    fireEvent.focus(row('b'));
    expect(screen.getByText('box b')).toBeTruthy();
    fireEvent.blur(row('b'));
    fireEvent.focus(check('a'));
    expect(screen.getByText('box a')).toBeTruthy();
    fireEvent.blur(check('a'));
    expect(screen.getByText('face a')).toBeTruthy();
  });

  it('chooses with the face’s tap, then shows every checkbox', () => {
    show(<Kept items={faced} checks="face" faceLane={56} />);
    fireEvent.click(check('a'));
    expect(screen.getByText('1 selected')).toBeTruthy();
    expect(check('a').getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('box b')).toBeTruthy();
    expect(drawn('b')).not.toBeNull();
  });

  it('draws plain rows as they are', () => {
    show(<SelectableList {...base} checks="face" faceLane={56} />);
    expect(screen.getByText('Content a')).toBeTruthy();
  });
});

describe('SelectableListShowcase', () => {
  it('shows every state, in English and in Spanish', () => {
    const first = show(<SelectableListShowcase />);
    expect(
      screen.getByText('Computer, faces at rest (a hover turns one into its checkbox)'),
    ).toBeTruthy();
    first.unmount();
    show(<SelectableListShowcase />, 'es');
    expect(
      screen.getByText(
        'Computadora, caras en reposo (al pasar el cursor, una se vuelve su casilla)',
      ),
    ).toBeTruthy();
  });
});
