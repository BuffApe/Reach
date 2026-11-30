import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { WELCOME_SENT, WELCOME_WEEK, welcome } from '../../../../prototype/data/welcome.ts';
import { journeys } from '../../../../prototype/journeys.ts';
import { flowIdOf } from '../../../../prototype/playbooks-flow.ts';
import { PlaybookScreen, PlaybooksScreen } from '../../../../prototype/playbooks-screens.tsx';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import { starterScenes } from '../../../../prototype/scenes-starters.ts';
import { listPropsOf, playbookPropsOf } from '../../../../prototype/scenes-starters-props.ts';
import { welcomeScenes } from '../../../../prototype/scenes-welcome.ts';
import { seed } from '../../../../prototype/seeds.ts';
import type { StarterState } from '../../../../prototype/seeds-starters.ts';
import { checkedOf } from '../../../../prototype/starters.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { HomeStarters } from './home-starters.tsx';
import { PlaybookSeries, type PlaybookSeriesProps } from './PlaybookSeries.tsx';
import { PlaybookStarter, type PlaybookStarterProps } from './PlaybookStarter.tsx';
import { PlaybookView } from './PlaybookView.tsx';
import { ShellPlaybooksView, ShellPlaybookView } from './shell-playbook-views.tsx';
import { ShellHomeView } from './shell-views.tsx';
import { type Size, SizeProvider } from './size.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en', size: Size = 'phone') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);
const flow = (page: Page, id: string) => page.reaches.flows.list.find((f) => f.id === id);

describe('the starter playbooks in the store (C-082)', () => {
  it('are on from the first day, and read the same week as More › The AI', () => {
    const page = seed('starters-list');
    expect(page.screen).toBe('playbooks');
    expect(page.reaches.playbooks.on).toMatchObject({ triage: 'on', check: 'on' });
    // What the check counts is every send so far: who it reached, who it skipped, what waits.
    const went = page.sent.filter((s) => s.went);
    expect(checkedOf(page).checked).toBe(went.reduce((n, s) => n + s.to.length, 0));
    expect(checkedOf(page).held).toBe(3);
  });

  it('the AI switched off is triage off; Sam sees the same', () => {
    const off = seed('starters-triage-off');
    expect(off.inbox.ai.off?.by).toBe('maya');
    expect(off.reaches.playbooks.open).toBe('triage');
    expect(seed('starters-sam').sendAs.viewer).toBe('teammate');
  });

  it('making the check stricter is the weekly limit, which the check then says', () => {
    const page = play(seed('starters-check'), { type: 'topics-limit', limit: 3 });
    expect(page.topics.limit).toBe(3);
  });
});

describe('the welcome series in the store (C-034)', () => {
  it('turns on as a running flow, sends nothing, and takes over from the old welcome', () => {
    const ready = seed('welcome-ready');
    expect(flow(ready, 'welcome')?.status).toBe('running');
    const on = seed('welcome-on');
    const f = flow(on, flowIdOf('welcome'));
    expect([f?.status, f?.sent, f?.topic, f?.source.kind]).toEqual([
      'running',
      0,
      'updates',
      'event',
    ]);
    expect(flow(on, 'welcome')?.status).toBe('off');
    expect(on.reaches.welcome.tookOver).toBe(true);
    expect(on.sent).toEqual(ready.sent);
    expect(on.balance).toBe(ready.balance);
  });

  it('a week on, its emails add up, and who is partway is named in its flow', () => {
    const week = seed('welcome-week');
    const f = flow(week, flowIdOf('welcome'));
    expect(f?.sent).toBe(WELCOME_SENT);
    expect(f?.people.map((x) => x.name)).toEqual(WELCOME_WEEK.next.map((x) => x.name));
    // Who never opened the first got only the first: the second went to fewer than opened it.
    const e = WELCOME_WEEK.emails;
    expect(e['mail-2'].sent).toBeLessThanOrEqual(e['mail-1'].opened);
    expect(e['mail-3'].sent).toBeLessThanOrEqual(e['mail-2'].opened);
    expect(e['mail-1'].sent).toBe(WELCOME_WEEK.signedUp - WELCOME_WEEK.notAgreed);
    // A second week changes nothing; it only counts once.
    expect(play(week, { type: 'welcome-week' })).toEqual(week);
  });

  it('a week passing does nothing while it is off', () => {
    const ready = seed('welcome-ready');
    expect(play(ready, { type: 'welcome-week' })).toEqual(ready);
  });

  it('paused, its people wait; on again, nothing turns the old welcome back on', () => {
    const off = seed('welcome-off');
    expect(flow(off, flowIdOf('welcome'))?.status).toBe('off');
    expect(flow(off, flowIdOf('welcome'))?.people.length).toBe(WELCOME_WEEK.next.length);
    const again = play(off, { type: 'playbook-on' });
    expect(flow(again, flowIdOf('welcome'))?.status).toBe('running');
    expect(flow(again, 'welcome')?.status).toBe('off');
  });

  it("can't turn on without her product's sign-ups", () => {
    const cannot = seed('welcome-cannot');
    expect(play(cannot, { type: 'playbook-on' })).toEqual(cannot);
  });

  it('waits for money with the balance at zero, whole', () => {
    expect(seed('welcome-short').balance).toBe(0);
    expect(seed('welcome-sam').sendAs.viewer).toBe('teammate');
  });

  it('its recipe is three emails over a week', () => {
    const sends = welcome.steps.filter((s) => s.body !== undefined);
    expect(sends.map((s) => s.id)).toEqual(['mail-1', 'mail-2', 'mail-3']);
  });

  for (const key of ['j-starters', 'j-welcome']) {
    it(`${key} lands on each step's screen`, () => {
      const j = journeys.find((x) => x.key === key);
      expect(j).toBeDefined();
      let page = seed(j?.base ?? 'starters-list');
      for (const step of j?.steps ?? []) {
        page = step.actions.reduce(reduce, page);
        expect(page.screen, step.caption).toBe(step.screen);
      }
    });
  }
});

const triage: PlaybookStarterProps = {
  did: { title: 'This week', line: '18 sorted', help: 'For $0.0516.' },
  off: { title: 'Off: the AI is switched off', body: 'Maya switched it off.' },
  title: 'How much it does',
  rows: [
    { id: 'sort', label: 'Spam', value: 'Alone' },
    { id: 'locked', label: 'Money', value: 'A draft at most', fixed: true },
    { id: 'weekly', label: 'At most 5', value: 'Yours', onChange: vi.fn() },
  ],
  changeLabel: 'Change',
  action: { label: 'Open The AI', onPress: vi.fn() },
};

describe('the starters’ part (C-082)', () => {
  it('says what it did, why it is off, each row, and the one place to change it', () => {
    show(<PlaybookStarter s={triage} />);
    expect(screen.getByText('18 sorted')).toBeTruthy();
    expect(screen.getByText('Off: the AI is switched off')).toBeTruthy();
    fireEvent.click(screen.getByText('Change'));
    expect(triage.rows[2]?.onChange).toHaveBeenCalled();
    fireEvent.click(screen.getByText('Open The AI'));
    expect(triage.action?.onPress).toHaveBeenCalled();
  });

  it('before any mail, and for Sam: no figure, no action, who changes it', () => {
    show(
      <PlaybookStarter
        desk
        s={{
          ...triage,
          did: { title: 'Nothing has come in yet', help: 'It starts with the first.' },
          off: undefined,
          action: undefined,
          only: 'Only Maya changes these.',
          changeLabel: undefined,
        }}
      />,
    );
    expect(screen.getByText('Only Maya changes these.')).toBeTruthy();
    expect(screen.queryByText('Change')).toBeNull();
    expect(screen.queryByText('Open The AI')).toBeNull();
  });
});

const series: PlaybookSeriesProps = {
  short: {
    title: 'These wait for money',
    body: 'Your balance is $0.00.',
    action: { label: 'Add money', onPress: vi.fn() },
  },
  takeover: 'Welcome new people is off now.',
  cost: 'At most three emails a person.',
  emailsTitle: 'Each email',
  emails: [{ id: 'mail-1', name: 'Welcome', when: 'Email 1', numbers: '9 sent · 7 opened' }],
  counted: ['Quinn Dunn and Sara Rossi never opened the first.'],
  next: {
    title: 'Next to go',
    cost: '5 emails: at most $0.01',
    rows: [
      { id: 'n1', name: 'Noor Castro', what: 'Email 2 · Thu 8:00 AM', wait: 'Waits for 8 AM' },
      { id: 'n2', name: 'Eli Abbott', what: 'Email 2 · Fri 9:40 AM' },
    ],
  },
};

describe('the series’ part (C-034)', () => {
  it('says what waits, each email, who never opened and who is next by name', () => {
    show(<PlaybookSeries s={series} />);
    fireEvent.click(screen.getByText('Add money'));
    expect(series.short?.action?.onPress).toHaveBeenCalled();
    expect(screen.getByText('9 sent · 7 opened')).toBeTruthy();
    expect(screen.getByText('Waits for 8 AM')).toBeTruthy();
    expect(screen.getByText('Noor Castro')).toBeTruthy();
  });

  it('for Sam, who adds money; and in a desk pane with nothing running yet', () => {
    show(
      <PlaybookSeries
        desk
        s={{ short: { title: 'These wait', body: 'Zero.', only: 'Only Maya adds money.' } }}
      />,
    );
    expect(screen.getByText('Only Maya adds money.')).toBeTruthy();
    expect(screen.queryByText('Add money')).toBeNull();
    cleanup();
    show(<PlaybookSeries desk s={{ ...series, short: undefined }} />);
    expect(screen.getByText('Next to go')).toBeTruthy();
  });

  it('sits in the playbook, between its numbers and its recipe', () => {
    show(
      <PlaybookView
        name={welcome.name}
        line={welcome.line}
        status="ready"
        steps={welcome.steps}
        who=""
        words=""
        cost=""
        gate=""
        series={series}
        starter={triage}
        onBack={noop}
        onToggle={noop}
        onAdd={noop}
        onEdit={noop}
        onMove={noop}
        onRemove={noop}
        onChoose={noop}
      />,
    );
    expect(screen.getByText('Each email')).toBeTruthy();
    expect(screen.getByText('How much it does')).toBeTruthy();
  });
});

describe('Home’s line (C-082)', () => {
  it('says the inbox is being sorted, or that the AI is off, and opens the playbooks', () => {
    const onPress = vi.fn();
    show(<HomeStarters line="Your inbox is being sorted." onPress={onPress} />);
    fireEvent.click(screen.getByText('See how'));
    expect(onPress).toHaveBeenCalled();
    cleanup();
    show(<HomeStarters line="The AI is off." off />);
    expect(screen.getByText('The AI is off.')).toBeTruthy();
    expect(screen.queryByText('See how')).toBeNull();
  });
});

describe('every starter and welcome scene draws', () => {
  it('in English and Spanish, on its own frame, with distinct keys', () => {
    const views = { ShellPlaybooksView, ShellPlaybookView, ShellHomeView } as Record<
      string,
      unknown
    >;
    const all = [...starterScenes, ...welcomeScenes];
    expect(new Set(all.map((s) => s.key)).size).toBe(all.length);
    for (const s of all) {
      expect(/^(playbooks|welcome)-/.test(s.key)).toBe(true);
      const View = views[s.view] as (p: object) => ReactNode;
      expect(View, s.key).toBeDefined();
      const frame = (s as { frame?: Size }).frame ?? 'phone';
      for (const locale of ['en', 'es'] as const) {
        show(<View {...(s.props as object)} />, locale, frame);
        cleanup();
      }
    }
  });
});

/** What a view's props say, without the callbacks. */
const words = (props: object) =>
  JSON.parse(JSON.stringify(props, (_k, v) => (typeof v === 'function' ? undefined : v)));

describe('the scenes say what the prototype’s app says', () => {
  const STATES: StarterState[] = [
    'starters-triage',
    'starters-triage-off',
    'starters-check',
    'starters-sam',
    'welcome-ready',
    'welcome-email',
    'welcome-on',
    'welcome-week',
    'welcome-short',
    'welcome-sam',
    'welcome-off',
    'welcome-cannot',
  ];
  for (const state of STATES) {
    it(state, () => {
      const page = seed(state);
      const c = commonFor();
      const app = (PlaybookScreen({ page, dispatch: noop, c }) as { props: object }).props;
      const mine = playbookPropsOf(page, c);
      const want = words(app) as Record<string, unknown>;
      const have = words(mine) as Record<string, unknown>;
      for (const key of [
        'name',
        'status',
        'steps',
        'summary',
        'who',
        'cost',
        'gate',
        'next',
        'need',
        'numbers',
        'offNote',
        'starter',
        'series',
        'editing',
      ]) {
        expect(have[key], `${state} ${key}`).toEqual(want[key]);
      }
    });
  }

  it('the list, for the starters and the series', () => {
    for (const state of ['starters-list', 'starters-none', 'welcome-week'] as const) {
      const page = { ...seed(state), screen: 'playbooks' as const };
      const c = commonFor();
      const app = words(
        (PlaybooksScreen({ page, dispatch: noop, c }) as { props: object }).props,
      ) as Record<string, { id: string }[]>;
      const mine = words(listPropsOf(page, c)) as Record<string, { id: string }[]>;
      const ours = (rows: { id: string }[] = []) =>
        rows.filter((r) => ['triage', 'check', 'welcome'].includes(r.id));
      for (const group of ['running', 'ready']) {
        expect(ours(mine[group]), `${state} ${group}`).toEqual(ours(app[group]));
      }
    }
  });
});
