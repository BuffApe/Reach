import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { historyOf, totalOf } from '../../../../prototype/balance-store.ts';
import {
  AFTER_DRAFT,
  AFTER_SEND,
  UPDATE_TAKEN,
  updateSend,
  usd,
} from '../../../../prototype/data/facts.ts';
import { resultsScenes } from '../../../../prototype/scenes-results.ts';
import { sendScenes } from '../../../../prototype/scenes-send.ts';
import { type Common, useCommon } from '../../../../prototype/screen-common.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { takenOf } from '../../../../prototype/send-card.ts';
import { gateNow } from '../../../../prototype/send-gate.ts';
import { ResultsScreen } from '../../../../prototype/send-results-screens.tsx';
import { UpdateCardScreen } from '../../../../prototype/send-screens.tsx';
import type { Page } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { ShellUpdateCardView, ShellUpdatePeopleView } from './shell-send-views.tsx';
import { type Size, SizeProvider } from './size.tsx';
import { UpdateCardView, type UpdateCardViewProps } from './UpdateCardView.tsx';
import { UpdatePeopleView, type UpdatePeopleViewProps } from './UpdatePeopleView.tsx';

/** The update's card and its people in look C (C-123): the comp's order, faces, folded checks. */
function show(ui: ReactNode, size: Size = 'phone') {
  const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const tap = (words: string) => fireEvent.click(screen.getByText(words));
const shell = { balance: '$1.99', onSelect: noop };
/** Where a text sits in the page, to compare the order of two. */
const at = (words: string) => document.body.innerHTML.indexOf(words);

const card: UpdateCardViewProps = {
  subject: 'The CSV export is live',
  draft: 'Hi there',
  faces: [{ name: 'Priya Nair', hue: 280 }, { name: 'Marcus Bell' }],
  people: '287 people · product updates',
  skipped: '10 are skipped: 9 haven’t answered.',
  time: 'Tomorrow at 10:00 AM',
  cost: '$0.04',
  checks: [
    { id: 'quiet', label: 'Quiet hours', status: 'pass', detail: 'Nobody gets it at night.' },
    { id: 'postal', label: 'Postal address', status: 'pass', detail: 'In the footer.' },
  ],
  delivery: 'draft',
  email: {
    from: 'Maya · Lumen Notes <hello@lumennotes.example>',
    layout: 'Lumen Notes',
    style: 'bold',
    logo: true,
    signature: 'Maya',
    address: '12 Main Street',
  },
  onBack: noop,
  onLater: noop,
  onNow: noop,
  onUndo: noop,
  onTopUp: noop,
  onRelease: noop,
  onResults: noop,
};

describe('the update card in look C', () => {
  it('leads with the email, then To, When, Checks and Cost, then Send and its undo line', () => {
    show(<UpdateCardView {...card} />);
    const order = [
      'The CSV export is live',
      '>To<',
      '>When<',
      '>Checks<',
      '>Cost<',
      'Send tomorrow',
    ];
    const places = order.map(at);
    expect(places.every((x) => x >= 0)).toBe(true);
    expect([...places].sort((a, b) => a - b)).toEqual(places);
    expect(screen.getByText('You can undo until it goes.')).toBeTruthy();
  });

  it('leads who gets it with faces, and opens them by name', () => {
    const onRecipients = vi.fn();
    const onUnagreed = vi.fn();
    show(<UpdateCardView {...card} onRecipients={onRecipients} onUnagreed={onUnagreed} />);
    expect(screen.getByRole('img', { name: 'Priya Nair' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Marcus Bell' })).toBeTruthy();
    tap('287 people · product updates');
    tap('10 are skipped: 9 haven’t answered.');
    expect(onRecipients).toHaveBeenCalledOnce();
    expect(onUnagreed).toHaveBeenCalledOnce();
  });

  it('folds the checks to one line when all pass, and opens them with a tap', () => {
    show(<UpdateCardView {...card} />);
    expect(screen.getByText('All 2 checks pass')).toBeTruthy();
    expect(screen.queryByText('Quiet hours')).toBeNull();
    tap('All 2 checks pass');
    expect(screen.getByText('Quiet hours')).toBeTruthy();
    expect(screen.getByText('Nobody gets it at night.')).toBeTruthy();
  });

  it('opens a check that needs a look at once, with its fix, and keeps the passing ones folded', () => {
    const onFix = vi.fn();
    show(
      <UpdateCardView
        {...card}
        checks={[
          card.checks[0] as UpdateCardViewProps['checks'][number],
          {
            id: 'spam',
            label: 'Spam signals',
            status: 'warning',
            detail: 'The subject shouts.',
            fixLabel: 'Edit the update',
            onFix,
          },
        ]}
      />,
    );
    expect(screen.getByText('Check this first')).toBeTruthy();
    expect(screen.getByText('The subject shouts.')).toBeTruthy();
    expect(screen.queryByText('Quiet hours')).toBeNull();
    tap('Edit the update');
    expect(onFix).toHaveBeenCalledOnce();
  });

  it('says Send waits while a check blocks it', () => {
    const onLater = vi.fn();
    show(
      <UpdateCardView
        {...card}
        onLater={onLater}
        checks={[{ id: 'postal', label: 'Postal address', status: 'blocked', detail: 'Missing.' }]}
      />,
    );
    expect(screen.getByText('Send waits until the checks pass.')).toBeTruthy();
    expect(screen.queryByText('You can undo until it goes.')).toBeNull();
    tap('Send tomorrow');
    expect(onLater).not.toHaveBeenCalled();
  });

  it('draws the email without the layout band or a logo tile: the business mark only', () => {
    show(<UpdateCardView {...card} />, 'desktop');
    expect(screen.getByText('L')).toBeTruthy();
    expect(screen.queryByRole('image')).toBeNull();
  });

  it('is pushed with no tab bar on a phone, and keeps the side rail on a computer', () => {
    show(<ShellUpdateCardView {...card} {...shell} />);
    expect(screen.queryByText('Reaches')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    cleanup();
    show(<ShellUpdateCardView {...card} {...shell} />, 'desktop');
    expect(screen.getByText('Reaches')).toBeTruthy();
    expect(screen.getByText('Send tomorrow')).toBeTruthy();
  });
});

const people: UpdatePeopleViewProps = {
  title: 'Who gets it',
  intro: 'Your people tagged "beta user" who agreed to the topic below.',
  people: [
    { id: 'p1', name: 'Priya Nair', note: 'Signup form, Oct 3, 2026', hue: 280 },
    { id: 'p2', name: 'Marcus Bell', note: 'Yes in your import file' },
  ],
  more: 'and 1 more',
  rest: [{ id: 'p3', name: 'Ana Ruiz', note: 'Yes in your import file' }],
  onBack: noop,
  onPerson: noop,
};

describe('the people behind a count in look C', () => {
  it('leads every row with a face, and opens a person', () => {
    const onPerson = vi.fn();
    show(<UpdatePeopleView {...people} onPerson={onPerson} />);
    expect(screen.getByRole('img', { name: 'Priya Nair' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Marcus Bell' })).toBeTruthy();
    tap('Marcus Bell');
    expect(onPerson).toHaveBeenCalledWith('p2');
    tap('and 1 more');
    expect(screen.getByRole('img', { name: 'Ana Ruiz' })).toBeTruthy();
  });

  it('is pushed with no tab bar on a phone', () => {
    show(<ShellUpdatePeopleView {...people} {...shell} />);
    expect(screen.queryByText('Reaches')).toBeNull();
    expect(screen.getByText('Who gets it')).toBeTruthy();
  });

  it('says who gets it in one short line', () => {
    const intro = (en as Record<string, string>)['app.people.intro.recipients'] ?? '';
    expect(intro.split('. ')).toHaveLength(1);
    expect(intro.length).toBeLessThan(80);
  });
});

/** A prototype screen with what every screen reads from the page. */
function Live(p: { page: Page; Screen: typeof UpdateCardScreen }) {
  const c: Common = useCommon(p.page, noop);
  return <p.Screen page={p.page} dispatch={noop} c={c} />;
}

/** The update's line in her balance history, once it went. */
const lineOf = (page: Page) =>
  historyOf(page).find((e) => e.id === `e-sends-${updateSend.id}`)?.cents;

describe('what the update took is the one amount the card, Results and the balance say', () => {
  it('takes its line in the history, and the balance after is that history', () => {
    const before = seed('update-scheduled');
    const sent = seed('update-sent');
    const line = lineOf(sent);
    expect(line).toBeDefined();
    expect(takenOf(sent)).toBe(line);
    expect(sent.balance).toBe(totalOf(historyOf(sent)));
    expect(sent.balance).toBe(before.balance - (line ?? 0));
    // Before it goes, the card says the most it can take; here that is more than it took.
    expect(gateNow(before).cost).toBeGreaterThan(line ?? 0);
  });

  it('says on the sent card what it took and what is left after that line', () => {
    const sent = seed('update-sent');
    const line = lineOf(sent) ?? 0;
    show(<Live page={sent} Screen={UpdateCardScreen} />);
    const words = `Charged ${usd(line)} when it went out. ${usd(sent.balance)} left.`;
    expect(screen.getByText(words)).toBeTruthy();
    expect(screen.getAllByText(usd(line)).length).toBeGreaterThan(0);
    expect(screen.queryByText(usd(gateNow(sent).cost))).toBeNull();
  });

  it('says on Results that it spent its line', () => {
    const page = seed('update-results');
    show(<Live page={page} Screen={ResultsScreen} />);
    expect(screen.getAllByText(usd(lineOf(page) ?? -1)).length).toBeGreaterThan(0);
    expect(screen.queryByText(usd(gateNow(page).cost))).toBeNull();
  });

  it('says the same in the scenes: the sent card and Results', () => {
    expect(AFTER_SEND).toBe(AFTER_DRAFT - UPDATE_TAKEN);
    const card = sendScenes.find((s) => s.key === 'update-card-sent')?.props as {
      cost: string;
      facts: { cost: string; balance: string };
    };
    expect(card.cost).toBe(usd(UPDATE_TAKEN));
    expect(card.facts.cost).toBe(usd(UPDATE_TAKEN));
    expect(card.facts.balance).toBe(usd(AFTER_SEND));
    for (const key of ['update-results', 'desktop-update-results']) {
      const results = resultsScenes.find((s) => s.key === key)?.props as {
        figures: { id: string; value: string }[];
      };
      expect(results.figures.find((f) => f.id === 'cost')?.value).toBe(usd(UPDATE_TAKEN));
    }
  });
});
