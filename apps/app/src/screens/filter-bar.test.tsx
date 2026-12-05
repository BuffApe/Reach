import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FilterBarShowcase } from '../../../../design/components/FilterBar.showcase.tsx';
import {
  FilterBar,
  type FilterBarProps,
  FilterMenu,
  SavedViews,
  type SavedViewsProps,
} from '../../../../design/components/FilterBar.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

const noop = () => {};
const tap = (words: string) => fireEvent.click(screen.getByText(words));

const bar: FilterBarProps = {
  filters: [
    {
      id: 'tag',
      label: 'Tag',
      options: [
        { id: 'beta', label: 'beta user' },
        { id: 'paying', label: 'paying' },
      ],
    },
    { id: 'topic', label: 'Topic', options: [{ id: 'updates', label: 'Updates' }] },
  ],
  onOpen: noop,
  onChange: noop,
  onClear: noop,
  words: {
    any: 'Any',
    clear: 'Clear filters',
    loading: 'One moment',
    loadingBody: 'Getting your list.',
    emptyTitle: 'No one matches',
    emptyBody: 'Clear a filter to see more.',
    errorTitle: "Couldn't load the list",
    errorBody: 'Try again.',
    retry: 'Try again',
  },
};

describe('FilterBar', () => {
  it('stands alone at a bar’s end: no Clear, and its menu is drawn by the page', () => {
    const used = { ...bar, filters: [{ ...bar.filters[0], value: 'beta' }] } as FilterBarProps;
    show(<FilterBar {...used} openId="tag" at="bar-end" />);
    expect(screen.getByText('Tag: beta user')).toBeTruthy();
    expect(screen.queryByText('Clear filters')).toBeNull();
    expect(screen.queryByRole('radiogroup')).toBeNull();
  });

  it('draws the open filter’s menu on its own, and its first choice turns the filter off', () => {
    const onChange = vi.fn();
    const onOpen = vi.fn();
    const used = [{ ...bar.filters[0], value: 'beta' }] as FilterBarProps['filters'];
    const { unmount } = show(
      <FilterMenu filters={used} any="Any" onOpen={onOpen} onChange={onChange} />,
    );
    expect(screen.queryByRole('radiogroup')).toBeNull();
    unmount();
    show(
      <FilterMenu
        filters={used}
        openId="tag"
        any="Any"
        onOpen={onOpen}
        onChange={onChange}
        at="end"
        place="over"
      />,
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Any' }));
    expect(onChange).toHaveBeenCalledWith('tag', null);
    expect(onOpen).toHaveBeenCalledWith(null);
  });

  it('ends its menu with a row that keeps the choice, and leaves the menu open', () => {
    const onPress = vi.fn();
    const onOpen = vi.fn();
    const used = { ...bar, filters: [{ ...bar.filters[0], value: 'beta' }] } as FilterBarProps;
    const keep = { label: 'Open like this each time', kept: false, onPress };
    const first = show(<FilterBar {...used} openId="tag" onOpen={onOpen} keep={keep} />);
    const row = screen.getByRole('checkbox', { name: 'Open like this each time' });
    expect(row.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(row);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
    first.unmount();
    show(<FilterBar {...used} openId="tag" keep={{ ...keep, kept: true }} />);
    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('true');
  });

  it('shows each filter as a chip, with the list under it', () => {
    show(
      <FilterBar {...bar}>
        <span>the list</span>
      </FilterBar>,
    );
    expect(screen.getByText('Tag')).toBeTruthy();
    expect(screen.getByText('Topic')).toBeTruthy();
    expect(screen.getByText('the list')).toBeTruthy();
    expect(screen.queryByText('Clear filters')).toBeNull();
  });

  it('opens a filter’s menu from its chip, and closes it from the same chip', () => {
    const onOpen = vi.fn();
    const first = show(<FilterBar {...bar} onOpen={onOpen} />);
    tap('Tag');
    expect(onOpen).toHaveBeenCalledWith('tag');
    first.unmount();
    show(<FilterBar {...bar} openId="tag" onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tag' }));
    expect(onOpen).toHaveBeenLastCalledWith(null);
  });

  it('chooses an option, and Any turns the filter off', () => {
    const onChange = vi.fn();
    const onOpen = vi.fn();
    const first = show(<FilterBar {...bar} openId="tag" onChange={onChange} onOpen={onOpen} />);
    tap('paying');
    expect(onChange).toHaveBeenCalledWith('tag', 'paying');
    expect(onOpen).toHaveBeenCalledWith(null);
    first.unmount();
    const filters = bar.filters.map((f) => (f.id === 'tag' ? { ...f, value: 'beta' } : f));
    show(<FilterBar {...bar} filters={filters} openId="tag" onChange={onChange} />);
    expect(screen.getByRole('radiogroup', { name: 'Tag' })).toBeTruthy();
    const chosen = screen.getByRole('radio', { checked: true });
    expect(chosen.textContent).toBe('beta user');
    tap('Any');
    expect(onChange).toHaveBeenLastCalledWith('tag', null);
  });

  it('says which choice is used on the chip, and offers to clear', () => {
    const onClear = vi.fn();
    const filters = bar.filters.map((f) => (f.id === 'tag' ? { ...f, value: 'beta' } : f));
    show(<FilterBar {...bar} filters={filters} onClear={onClear} />);
    expect(screen.getByText('Tag: beta user')).toBeTruthy();
    tap('Clear filters');
    expect(onClear).toHaveBeenCalledOnce();
  });

  it('says nothing matches, and offers to clear a filter once, beside the chips', () => {
    const onClear = vi.fn();
    const filters = bar.filters.map((f) => (f.id === 'tag' ? { ...f, value: 'paying' } : f));
    show(<FilterBar {...bar} filters={filters} status="empty" onClear={onClear} />);
    expect(screen.getByText('No one matches')).toBeTruthy();
    tap('Clear filters');
    expect(onClear).toHaveBeenCalledOnce();
  });

  it('says it is loading, and offers a retry when it did not load', () => {
    const onRetry = vi.fn();
    const first = show(<FilterBar {...bar} status="loading" />);
    expect(screen.getByText('One moment')).toBeTruthy();
    first.unmount();
    show(<FilterBar {...bar} status="error" onRetry={onRetry} />);
    tap('Try again');
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

const saved: SavedViewsProps = {
  views: [
    { id: 'beta', label: 'Beta users' },
    { id: 'paying', label: 'Paying' },
  ],
  current: null,
  onSelect: noop,
  allLabel: 'Everyone',
  saveLabel: 'Save this view',
  onSave: noop,
  nameLabel: 'Name this view',
  confirmLabel: 'Save',
  onConfirm: noop,
};

describe('SavedViews', () => {
  it('lists the saved views after Everyone, and opens one', () => {
    const onSelect = vi.fn();
    show(<SavedViews {...saved} onSelect={onSelect} />);
    tap('Beta users');
    expect(onSelect).toHaveBeenCalledWith('beta');
    tap('Everyone');
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it('offers to save filters that are not a view yet', () => {
    const onSave = vi.fn();
    show(<SavedViews {...saved} canSave onSave={onSave} />);
    tap('Save this view');
    expect(onSave).toHaveBeenCalledOnce();
  });

  it('says a view has changed since it was saved', () => {
    show(
      <SavedViews {...saved} current="beta" canSave changedLabel="Changed since you saved it" />,
    );
    expect(screen.getByText('Changed since you saved it')).toBeTruthy();
  });

  it('asks for a name, and saves it', () => {
    const onConfirm = vi.fn();
    show(
      <SavedViews {...saved} naming name="Beta on updates" onName={noop} onConfirm={onConfirm} />,
    );
    expect(screen.queryByText('Save this view')).toBeNull();
    tap('Save');
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});

describe('FilterBarShowcase', () => {
  it('shows every state, in English and in Spanish', () => {
    const first = show(<FilterBarShowcase />);
    expect(screen.getByText('Nothing matches')).toBeTruthy();
    first.unmount();
    show(<FilterBarShowcase />, 'es');
    expect(screen.getByText('Nada coincide')).toBeTruthy();
  });
});
