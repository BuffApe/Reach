import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { kindSuggestions } from '../../../../prototype/data/kinds.ts';
import { people } from '../../../../prototype/data/people.ts';
import { everyone } from '../../../../prototype/data/roster.ts';
import { inboxPropsOf } from '../../../../prototype/inbox-props.ts';
import { railOf } from '../../../../prototype/inbox-rows.ts';
import { journeys } from '../../../../prototype/journeys.ts';
import { inboxKinds, inChip } from '../../../../prototype/kind-props.ts';
import {
  kindByName,
  kindNow,
  noKinds,
  reduceKinds,
  suggestionFor,
} from '../../../../prototype/kinds-store.ts';
import { PeopleScreen, PersonScreen } from '../../../../prototype/people-screens.tsx';
import { commonFor, sign } from '../../../../prototype/scenes-inbox-kit.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { LENA } from '../../../../prototype/seeds-kinds.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { ShellInboxView } from './shell-inbox-views.tsx';
import { SizeProvider } from './size.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const tap = (words: string) => fireEvent.click(screen.getByText(words));
const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);
const idOf = (name: string) => everyone.find((p) => p.name === name)?.id ?? '';
const suggestion = kindSuggestions[0];

/** The inbox of a page on screen at a phone's size, as the prototype builds it. */
function inbox(page: Page, dispatch = vi.fn()) {
  const c = { ...commonFor(), kindOf: (name: string) => kindByName(page.kinds, name) };
  const props = inboxPropsOf(page.inbox, page.screen, 'phone', sign, c, dispatch);
  show(
    <ShellInboxView
      {...props}
      balance="$1.94"
      onSelect={vi.fn()}
      rail={railOf(page.inbox, c, vi.fn())}
    />,
  );
  return props;
}

describe('kinds on People and a person (C-115)', () => {
  it('shows each one’s kind on their row, and a chip for each kind someone is', () => {
    const dispatch = vi.fn();
    show(<PeopleScreen page={seed('kinds-people-new')} dispatch={dispatch} c={commonFor()} />);
    expect(screen.getByText('Lena Haugen')).toBeTruthy();
    expect(screen.getByText('Kofi Mensah')).toBeTruthy();
    expect(screen.queryByText('Priya Nair')).toBeNull();
    expect(screen.getAllByText('New · beta user')).toHaveLength(2);
    expect(screen.getByText(/^2 people · \d+ agreed to email$/)).toBeTruthy();
    for (const chip of ['Customers', 'Investors', 'Partners', 'Suppliers', 'Press', 'paying'])
      expect(screen.getByText(chip)).toBeTruthy();
    expect(screen.queryByText('Candidates')).toBeNull();
    tap('Investors');
    tap('paying');
    expect(dispatch).toHaveBeenCalledWith({ type: 'people-tag', tag: 'kind:investor' });
    expect(dispatch).toHaveBeenCalledWith({ type: 'people-tag', tag: 'tag:paying' });
  });

  it('waits on Reach’s suggestion while Lena is New, and never sets it alone', () => {
    const dispatch = vi.fn();
    const page = seed('kind-suggested');
    expect(kindNow(page.kinds, LENA)).toBe('new');
    show(<PersonScreen page={page} dispatch={dispatch} c={commonFor()} />);
    expect(screen.getByText('Reach suggests Candidate')).toBeTruthy();
    expect(screen.getByText(suggestion?.why ?? '')).toBeTruthy();
    tap('Mark as Candidate');
    tap('Dismiss');
    fireEvent.click(screen.getByRole('button', { name: 'Kind: New. Change it' }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'kinds-set', id: LENA, kind: 'candidate' });
    expect(dispatch).toHaveBeenCalledWith({ type: 'kinds-decline', id: suggestion?.id });
    expect(dispatch).toHaveBeenCalledWith({ type: 'kinds-pick', open: true });
  });

  it('opens every kind, says what a kind changes, and picks one in a tap', () => {
    const dispatch = vi.fn();
    show(<PersonScreen page={seed('kind-picking')} dispatch={dispatch} c={commonFor()} />);
    expect(screen.getAllByText('What is Lena Haugen to you?').length).toBeGreaterThan(0);
    expect(screen.getByText(/A kind only sorts your people/)).toBeTruthy();
    tap('Advisor');
    expect(dispatch).toHaveBeenCalledWith({ type: 'kinds-set', id: LENA, kind: 'advisor' });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'kinds-pick', open: false });
  });

  it('says what it changed to, with Undo; offline the kind is only shown', () => {
    const dispatch = vi.fn();
    const first = show(
      <PersonScreen page={seed('kind-changed')} dispatch={dispatch} c={commonFor()} />,
    );
    expect(screen.getByText('Changed to Candidate.')).toBeTruthy();
    expect(screen.queryByText('Reach suggests Candidate')).toBeNull();
    tap('Undo');
    expect(dispatch).toHaveBeenCalledWith({ type: 'kinds-undo' });
    first.unmount();
    const offline: Page = { ...seed('kind-suggested'), net: 'offline' };
    show(<PersonScreen page={offline} dispatch={dispatch} c={commonFor('offline')} />);
    expect(screen.getByText('Reach suggests Candidate')).toBeTruthy();
    expect(screen.queryByText('Mark as Candidate')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Kind: New. Change it' })).toBeNull();
  });

  it('says it in Spanish', () => {
    const priya = play(seed('people-in'), { type: 'people-open', id: people[0]?.id ?? '' });
    show(<PersonScreen page={priya} dispatch={vi.fn()} c={commonFor(undefined, 'es')} />, 'es');
    expect(screen.getByText('Inversionista')).toBeTruthy();
  });
});

describe('kinds in the store (C-115)', () => {
  it('reads what the import and the team set, and New for nobody sorted', () => {
    expect(kindNow(noKinds, people[0]?.id ?? '')).toBe('investor');
    expect(kindNow(noKinds, idOf('Ana Ruiz'))).toBe('customer');
    expect(kindNow(noKinds, idOf('Ravi Menon'))).toBe('partner');
    expect(kindNow(noKinds, idOf('Kofi Mensah'))).toBe('new');
    expect(kindByName(noKinds, 'The Small Teams Letter')).toBeUndefined();
    expect(suggestionFor(noKinds, idOf('Kofi Mensah'))).toBeUndefined();
  });

  it('takes a suggestion, undoes it back to New, and a declined one stays gone', () => {
    const set = reduceKinds(noKinds, { type: 'kinds-set', id: LENA, kind: 'candidate' }, false);
    expect(kindNow(set, LENA)).toBe('candidate');
    expect(suggestionFor(set, LENA)).toBeUndefined();
    expect(set.last).toEqual({ id: LENA, was: 'new', now: 'candidate' });
    const undone = reduceKinds(set, { type: 'kinds-undo' }, false);
    expect(kindNow(undone, LENA)).toBe('new');
    expect(suggestionFor(undone, LENA)?.kind).toBe('candidate');
    expect(reduceKinds(undone, { type: 'kinds-undo' }, false)).toBe(undone);
    const declined = reduceKinds(
      noKinds,
      { type: 'kinds-decline', id: suggestion?.id ?? '' },
      false,
    );
    expect(suggestionFor(declined, LENA)).toBeUndefined();
    expect(reduceKinds(declined, { type: 'kinds-decline', id: suggestion?.id ?? '' }, false)).toBe(
      declined,
    );
  });

  it('changes nothing for the same kind, and nothing offline', () => {
    const same = reduceKinds(noKinds, { type: 'kinds-set', id: LENA, kind: 'new' as never }, false);
    expect(same.last).toBeNull();
    const picking = reduceKinds(noKinds, { type: 'kinds-pick', open: true }, false);
    expect(picking.picking).toBe(true);
    const off = reduceKinds(picking, { type: 'kinds-set', id: LENA, kind: 'investor' }, true);
    expect(off).toEqual({ ...noKinds, picking: false });
  });

  it('only sorts: nobody is reached and consent stays the same', () => {
    const page = seed('kind-suggested');
    const after = play(page, { type: 'kinds-set', id: LENA, kind: 'investor' });
    expect(after.people).toEqual(page.people);
    expect(after.sent).toEqual(page.sent);
    expect(after.balance).toBe(page.balance);
  });

  it('keeps a person in a chip by kind or tag', () => {
    const priya = people[0];
    if (!priya) throw new Error('Priya is in the sample');
    expect(inChip(priya, 'kind:investor', noKinds)).toBe(true);
    expect(inChip(priya, 'kind:customer', noKinds)).toBe(false);
    expect(inChip(priya, 'tag:beta user', noKinds)).toBe(true);
    expect(inChip(priya, 'paying', noKinds)).toBe(false);
  });
});

describe('kinds in the inbox (C-115)', () => {
  it('says each sender’s kind, and Shared shows only partners', () => {
    const all = seed('inbox-kind-partner');
    const props = inbox(all);
    if (props.pane.kind !== 'list') throw new Error('Shared is a list');
    expect(props.pane.props.rows.length).toBeGreaterThan(0);
    expect(props.pane.props.rows.every((r) => r.kind === 'Partner')).toBe(true);
    expect(screen.getAllByText('Partner').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Kind: Partner' })).toBeTruthy();
  });

  it('opens the kinds the team talks to, and says when nobody of one is here', () => {
    const menu = play(seed('inbox-kind-partner'), { type: 'inbox-kind-menu', open: true });
    expect(menu.inbox.kindMenu).toBe(true);
    const c = commonFor();
    const kinds = inboxKinds(
      menu.inbox.convs.map((x) => x.with),
      c,
    ).map((k) => k.id);
    expect(kinds).toContain('investor');
    expect(kinds).not.toContain('advisor');
    const none = play(
      menu,
      { type: 'inbox-view', view: 'for-me' },
      { type: 'inbox-kind', kind: 'press' },
    );
    expect(none.inbox.kindMenu).toBe(false);
    const dispatch = vi.fn();
    inbox(none, dispatch);
    expect(screen.getByText('Nobody of that kind here')).toBeTruthy();
    for (const clear of screen.getAllByText('Clear')) fireEvent.click(clear);
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-kind', kind: null });
  });

  it('opens the kind menu from its chip, and shows one kind in a tap', () => {
    const dispatch = vi.fn();
    const first = inbox(seed('inbox-shared'), dispatch);
    if (first.pane.kind !== 'list') throw new Error('Shared is a list');
    fireEvent.click(screen.getByRole('button', { name: /^Kind/ }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-kind-menu', open: true });
  });

  it('shows the kinds in its menu, and picks one', () => {
    const dispatch = vi.fn();
    inbox(play(seed('inbox-shared'), { type: 'inbox-kind-menu', open: true }), dispatch);
    fireEvent.click(screen.getByRole('radio', { name: 'Partner' }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'inbox-kind', kind: 'partner' });
  });

  it('plays the journey: suggested, taken, undone, picked, then People and the inbox', () => {
    const j = journeys.find((x) => x.key === 'j-kinds');
    if (!j) throw new Error('the journey is there');
    const end = j.steps.reduce((page, step) => play(page, ...step.actions), seed(j.base));
    expect(end.screen).toBe('inbox-view');
    expect(kindNow(end.kinds, LENA)).toBe('candidate');
    expect(end.people.tag).toBe('kind:candidate');
    expect(end.inbox.kind).toBe('candidate');
  });
});
