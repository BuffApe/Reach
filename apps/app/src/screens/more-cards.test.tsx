import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MenuRowsShowcase } from '../../../../design/components/MenuRows.showcase.tsx';
import { Mark } from '../../../../design/parts/Mark.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { OwnerFace } from './LineOwner.tsx';
import { saidByNote } from './LinesView.tsx';
import { MoreView, type MoreViewProps } from './MoreView.tsx';
import { moreGroups } from './more-rows.ts';
import { type Size, SizeProvider } from './size.tsx';

function show(ui: ReactNode, size: Size = 'phone', locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const t = createI18n({ catalogs: [{ en, es }], locale: 'en' }).forLocale('en');

const every: MoreViewProps = {
  balance: '$1.94',
  address: 'ready',
  business: 'Lumen Notes',
  postalSaved: true,
  onBalance: noop,
  onLines: noop,
  onKnows: noop,
  onAi: noop,
  onTeam: noop,
  onLook: noop,
  onPostal: noop,
  onAddress: noop,
  onBusiness: noop,
  onAlerts: noop,
  onPrivacy: noop,
  onSettings: noop,
};

describe('More in three cards (PEOPLE-16)', () => {
  it('groups the workspace, you and your team, and Reach, in that order', () => {
    const groups = moreGroups(t, every);
    expect(groups.map((g) => g.title)).toEqual(['Your workspace', 'You and your team', 'Reach']);
    expect(groups.map((g) => g.items.map((i) => i.id))).toEqual([
      ['business', 'address', 'lines', 'postal', 'look'],
      ['team', 'alerts'],
      ['balance', 'knows', 'ai', 'privacy', 'settings'],
    ]);
  });

  it('leaves out a card with nothing built in it, and a business with no name has no line', () => {
    const groups = moreGroups(t, {
      balance: '$2.00',
      address: 'none',
      business: '',
      onBalance: noop,
      onBusiness: noop,
      onSettings: noop,
    });
    expect(groups.map((g) => g.id)).toEqual(['workspace', 'reach']);
    expect(groups[0]?.items[0]?.help).toBeUndefined();
  });

  it('draws no sparkle: What Reach knows is a book, the postal address a map', () => {
    const icons = moreGroups(t, every).flatMap((g) => g.items.map((i) => i.icon));
    expect(icons).not.toContain('sparkles');
    expect(icons).toContain('book-open');
    expect(icons).toContain('map');
  });

  it('says where things stand as a word, with a check when done, never a chip', () => {
    const done = show(<MoreView {...every} />);
    expect(screen.getAllByText('Connected')).toHaveLength(1);
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(screen.getByText('$1.94')).toBeTruthy();
    done.unmount();
    show(<MoreView {...every} address="skipped" postalSaved={false} />);
    expect(screen.getByText('Skipped for now')).toBeTruthy();
    expect(screen.getByText('Not yet')).toBeTruthy();
  });

  it('ends no help line with a period, in either language', () => {
    for (const g of moreGroups(t, every)) {
      for (const item of g.items) expect(item.help ?? '').not.toMatch(/\.$/);
    }
    const spanish = createI18n({ catalogs: [{ en, es }], locale: 'es' }).forLocale('es');
    for (const g of moreGroups(spanish, every)) {
      for (const item of g.items) expect(item.help ?? '').not.toMatch(/\.$/);
    }
  });

  it('opens each row, on a phone and in two columns on a computer', () => {
    const onKnows = vi.fn();
    const onAlerts = vi.fn();
    const phone = show(<MoreView {...every} onKnows={onKnows} />);
    fireEvent.click(screen.getByText('What Reach knows'));
    phone.unmount();
    show(<MoreView {...every} onAlerts={onAlerts} />, 'desktop');
    expect(screen.getByText('Your workspace')).toBeTruthy();
    expect(screen.getByText('Reach')).toBeTruthy();
    fireEvent.click(screen.getByText('Alerts'));
    expect(onKnows).toHaveBeenCalledOnce();
    expect(onAlerts).toHaveBeenCalledOnce();
  });

  it('keeps one column when only one card has rows, and at a tablet', () => {
    show(
      <MoreView balance="$2.00" address="none" business="" onBalance={noop} onSettings={noop} />,
      'desktop',
    );
    expect(screen.getByText('Reach')).toBeTruthy();
    expect(screen.queryByText('Your workspace')).toBeNull();
  });

  it('names the workspace’s card for someone who isn’t its Owner, and says it in Spanish', () => {
    const team = show(<MoreView {...every} workspaceName="Lumen Notes" />, 'tablet');
    expect(screen.getByText('This workspace')).toBeTruthy();
    team.unmount();
    show(<MoreView {...every} />, 'phone', 'es');
    expect(screen.getByText('Tu espacio de trabajo')).toBeTruthy();
    expect(screen.getByText('Tú y tu equipo')).toBeTruthy();
  });

  it('shows its rows in the showcase', () => {
    show(<MenuRowsShowcase />, 'tablet');
    expect(screen.getByText('MenuRows')).toBeTruthy();
    expect(screen.getByText('With no head')).toBeTruthy();
  });
});

describe('the team’s address wears the workspace’s mark (PEOPLE-11)', () => {
  it('draws the mark’s letter at each size, and faces until the name is known', () => {
    const maya = { name: 'Maya Torres', hue: 32 };
    const sam = { name: 'Sam Okafor', hue: 205 };
    const team = show(
      <>
        <OwnerFace
          owner={{ kind: 'team', faces: [maya, sam], workspace: 'Lumen Notes' }}
          size={40}
        />
        <Mark name="Lumen Notes" size={32} />
        <Mark name="Okafor Studio" size={56} />
      </>,
    );
    expect(screen.getAllByText('L')).toHaveLength(2);
    expect(screen.getByText('O')).toBeTruthy();
    team.unmount();
    show(<OwnerFace owner={{ kind: 'team', faces: [maya, sam] }} size={40} />);
    expect(screen.queryByText('L')).toBeNull();
    expect(screen.getByLabelText('Maya Torres')).toBeTruthy();
  });
});

describe('a line says where it stands only when it isn’t ready (PEOPLE-12)', () => {
  const row = (status: 'ready' | 'waiting' | 'held') => ({
    id: status,
    address: `${status}@x.example`,
    purpose: 'Sales',
    status,
  });

  it('leaves it to the note when every row stands so and the note says it', () => {
    expect(saidByNote({ rows: [row('waiting')], note: 'waiting' })).toBe('waiting');
    expect(saidByNote({ rows: [row('waiting'), row('ready')], note: 'waiting' })).toBeUndefined();
    expect(saidByNote({ rows: [row('held')], note: 'ready', held: 'x.example' })).toBe('held');
    expect(saidByNote({ rows: [row('ready')], note: 'ready' })).toBeUndefined();
  });
});
