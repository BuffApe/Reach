import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { playbookSentence, unreadableSentence } from '../../../../prototype/data/playbooks-own.ts';
import { WELCOME_SENT, WELCOME_WEEK, welcome } from '../../../../prototype/data/welcome.ts';
import { journeys } from '../../../../prototype/journeys.ts';
import { recOf } from '../../../../prototype/playbooks-flow.ts';
import { canTurnOn, flowIdOf, onCount, stepsOf } from '../../../../prototype/playbooks-store.ts';
import { playbookScenes } from '../../../../prototype/scenes-playbooks.ts';
import { laterProps, listOnRows } from '../../../../prototype/scenes-playbooks-parts.ts';
import { seed, states } from '../../../../prototype/seeds.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { HomeView } from './HomeView.tsx';
import { PlaybooksView } from './PlaybooksView.tsx';
import { PlaybookView, type PlaybookViewProps } from './PlaybookView.tsx';
import { SendView } from './SendView.tsx';
import { ShellPlaybooksView, ShellPlaybookView } from './shell-playbook-views.tsx';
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
const flow = (page: Page, id: string) => page.reaches.flows.list.find((f) => f.id === flowIdOf(id));

describe('playbooks in the store (C-033)', () => {
  it('opens from Reaches, and nothing is sent while she looks', () => {
    const base = seed('section-reaches');
    const page = play(base, { type: 'playbook-list' }, { type: 'playbook-open', id: 'welcome' });
    expect(page.screen).toBe('playbook');
    expect(page.sent).toEqual(base.sent);
    expect(page.reaches.flows.list).toEqual(base.reaches.flows.list);
    expect(page.balance).toBe(base.balance);
  });

  it('"Turn on" starts it as a running flow with nobody in it, and sends nothing', () => {
    const before = seed('playbook-ready');
    const page = seed('playbook-on');
    const f = flow(page, 'welcome');
    expect(f?.status).toBe('running');
    expect(f?.name).toBe(welcome.name);
    // A marketing flow: it goes only to people who agreed to product updates, through the gate.
    expect(f?.topic).toBe('updates');
    expect([f?.sent, f?.people.length]).toEqual([0, 0]);
    expect(page.sent).toEqual(before.sent);
    expect(page.reaches.playbooks.on.welcome).toBe('on');
    expect(onCount(page.reaches.playbooks)).toBe(3);
  });

  it('runs her pick, her steps and her words, not the template’s (J4 step 4)', () => {
    const page = play(
      seed('playbook-ready'),
      { type: 'playbook-remove', step: 'tell' },
      { type: 'playbook-edit', step: 'mail-3' },
      { type: 'playbook-edit-body', text: 'Hi {first name}, a week in. Anything stuck?' },
      { type: 'playbook-save' },
      { type: 'playbook-on' },
    );
    const f = flow(page, 'welcome');
    expect(f?.steps.map((s) => s.id)).toEqual([
      'when',
      'mail-1',
      'wait-1',
      'opened',
      'mail-2',
      'wait-2',
      'mail-3',
    ]);
    expect(f?.steps.find((s) => s.id === 'mail-3')).toMatchObject({
      act: 'send',
      detail: 'Hi {first name}, a week in. Anything stuck?',
    });
    // Her pick runs as she left it: Trial ended's second email, with no offer.
    const trial = flow(seed('nudge-trial-on'), 'trial-ending');
    expect(trial?.steps.find((s) => s.id === 'offer')?.text).toBe(
      'What the second email offers: No offer: it asks what got in the way',
    );
  });

  it('keeps what starts it first, and changes nothing once it is on', () => {
    const ready = seed('playbook-ready');
    const tried = play(
      ready,
      { type: 'playbook-remove', step: 'when' },
      { type: 'playbook-move', step: 'mail-1', delta: -1 },
    );
    expect(stepsOf(tried.reaches.playbooks).map((s) => s.id)[0]).toBe('when');
    expect(stepsOf(tried.reaches.playbooks)[1]?.id).toBe('mail-1');
    const on = seed('playbook-on');
    const changed = play(on, { type: 'playbook-remove', step: 'tell' });
    expect(changed.reaches.playbooks).toEqual({ ...on.reaches.playbooks });
  });

  it('a week on, its numbers are on the flow; off, nobody new gets in', () => {
    const week = seed('playbook-week');
    expect(flow(week, 'welcome')?.sent).toBe(WELCOME_SENT);
    expect(Date.parse(week.now)).toBeGreaterThan(Date.parse(seed('playbook-on').now));
    const off = seed('playbook-off');
    expect(flow(off, 'welcome')?.status).toBe('off');
    // Off, her steps can change; on again, the same flow carries on with them, and its numbers.
    const again = play(off, { type: 'playbook-remove', step: 'tell' }, { type: 'playbook-on' });
    const flows = again.reaches.flows.list.filter((f) => f.id === flowIdOf('welcome'));
    expect(flows).toHaveLength(1);
    expect(flows[0]?.sent).toBe(WELCOME_SENT);
    expect(flows[0]?.steps.some((s) => s.id === 'tell')).toBe(false);
  });

  it("one that can't turn on, or comes later, stays off; a starter has no off", () => {
    for (const state of ['playbook-cannot', 'playbook-later'] as const) {
      const page = seed(state);
      expect(canTurnOn(page.reaches.playbooks)).toBe(false);
      expect(play(page, { type: 'playbook-on' })).toEqual(page);
    }
    const triage = play(seed('playbooks-list'), { type: 'playbook-open', id: 'triage' });
    expect(play(triage, { type: 'playbook-off' }).reaches.playbooks.on.triage).toBe('on');
  });

  it('a shared playbook asks for its link first', () => {
    const link = seed('playbook-link');
    expect(link.reaches.playbooks.linked).toBe(false);
    expect(canTurnOn(link.reaches.playbooks)).toBe(false);
    const opened = seed('playbook-shared');
    expect(opened.reaches.playbooks.linked).toBe(true);
    expect(canTurnOn(opened.reaches.playbooks)).toBe(true);
  });

  it('a sentence waits for "Looks right"; one it can’t read asks what starts it', () => {
    const made = seed('playbook-sentence');
    expect(made.reaches.playbooks.made).toBe('made');
    expect(canTurnOn(made.reaches.playbooks)).toBe(false);
    const on = play(made, { type: 'playbook-check' }, { type: 'playbook-on' });
    expect(flow(on, 'sentence')?.source.kind).toBe('stripe');
    expect(playbookSentence).toMatch(/pays/);
    const unread = seed('playbook-trigger');
    expect(unread.reaches.playbooks.made).toBe('cannot');
    expect(unreadableSentence).not.toMatch(/pay/);
    const picked = play(
      unread,
      { type: 'playbook-trigger', id: 'joins' },
      { type: 'playbook-check' },
      { type: 'playbook-on' },
    );
    expect(flow(picked, 'sentence')?.source.kind).toBe('list');
    expect(flow(picked, 'sentence')?.steps[0]?.text).toBe('Someone joins your list');
  });
});

/** Every flow a playbook turned on runs the recipe she has: its steps, words and pick. */
function runsWhatSheSaw(page: Page, where: string) {
  const s = page.reaches.playbooks;
  for (const [id, on] of Object.entries(s.on)) {
    const f = flow(page, id);
    if (on !== 'on' || !f) continue;
    const want = stepsOf(s, id).map((r) => [r.id, recOf(r).text, recOf(r).detail]);
    const have = f.steps.map((x) => [x.id, x.text, x.detail]);
    expect(have, `${where}: ${id} runs other steps`).toEqual(want);
  }
}

describe('what runs is what she saw (C-033, J4 step 4)', () => {
  it('in every named state', () => {
    for (const st of states) runsWhatSheSaw(seed(st.key), st.key);
  });

  for (const j of journeys) {
    it(`${j.key}: after every action`, () => {
      let page = seed(j.base);
      j.steps.forEach((step, i) => {
        for (const a of step.actions) {
          page = reduce(page, a);
          runsWhatSheSaw(page, `${j.key} step ${i + 1}`);
        }
      });
    });
  }
});

const view: PlaybookViewProps = {
  name: welcome.name,
  line: welcome.line,
  status: 'ready',
  steps: welcome.steps,
  summary: 'Who signs up from now on · about $0.0001 an email · every send checked',
  who: welcome.reach.who,
  words: welcome.words,
  cost: 'About $0.0001 an email.',
  gate: 'Every email passes the checks.',
  onBack: noop,
  onToggle: noop,
  onAdd: noop,
  onEdit: noop,
  onMove: noop,
  onRemove: noop,
  onChoose: noop,
};

describe('the playbook views (C-033)', () => {
  it('lists rows with what they did or need, and no chip that repeats its heading', () => {
    const onOpen = vi.fn();
    const onShared = vi.fn();
    show(<PlaybooksView {...listOnRows} onOpen={onOpen} onShared={onShared} onBack={noop} />);
    fireEvent.click(screen.getByLabelText(`${welcome.name}. ${WELCOME_SENT} sent`));
    expect(onOpen).toHaveBeenCalledWith('welcome');
    // One row a job (PLAY-06): the check-in, the beta question and the month off are folded in.
    expect(screen.queryByText('First-week check-in')).toBeNull();
    expect(screen.queryByText('Needs a yes')).toBeNull();
    expect(screen.getByText('After the first release')).toBeTruthy();
    expect(screen.queryByText('On')).toBeNull();
    expect(screen.queryByText('Ready')).toBeNull();
    fireEvent.click(screen.getByText('Copy a playbook someone shared'));
    expect(onShared).toHaveBeenCalled();
  });

  it('says who, cost and checks in one line, folds the rest, and has "Turn on"', () => {
    const onToggle = vi.fn();
    show(<PlaybookView {...view} onToggle={onToggle} />);
    expect(screen.getByText(view.summary ?? '')).toBeTruthy();
    expect(screen.queryByText('Checks')).toBeNull();
    fireEvent.click(screen.getByText('Who, its words, cost and checks'));
    expect(screen.getByText('Checks')).toBeTruthy();
    fireEvent.click(screen.getByText('Show less'));
    expect(screen.queryByText('Checks')).toBeNull();
    // The one primary, with what it does said under it.
    fireEvent.click(screen.getByText('Turn on'));
    expect(onToggle).toHaveBeenCalled();
    expect(screen.getByText(/nothing goes now/)).toBeTruthy();
  });

  it('says what is missing, with no "Turn on"', () => {
    show(
      <PlaybookView
        {...view}
        status="cannot"
        need={{
          title: 'Nobody has said yes to offers',
          body: 'Ask.',
          action: 'Ask',
          onAction: noop,
        }}
      />,
    );
    expect(screen.getByText('Nobody has said yes to offers')).toBeTruthy();
    expect(screen.queryByText('Turn on')).toBeNull();
  });

  it('once on, the switch says so once, and the steps only read', () => {
    show(<PlaybookView {...view} status="on" next="Nothing has gone yet." />, 'es');
    expect(screen.getAllByText('Activa').length).toBeGreaterThan(0);
    expect(screen.queryByText('Activar')).toBeNull();
    expect(screen.queryByText('Está activa')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Editar / })).toBeNull();
    expect(screen.getByText(/apágala primero/)).toBeTruthy();
  });

  it('asks for a shared link first, with "Open it" as the one action', () => {
    const onLink = vi.fn();
    show(
      <PlaybookView
        {...view}
        steps={[]}
        link={{ value: 'https://x.example/p', onChange: noop }}
        onLink={onLink}
      />,
    );
    fireEvent.click(screen.getByText('Open it'));
    expect(onLink).toHaveBeenCalled();
    expect(screen.queryByText('Turn on')).toBeNull();
  });

  it('prices a text as a text, after the first release', () => {
    expect(laterProps.cost).toMatch(/a text/);
    expect(laterProps.gate).toMatch(/STOP/);
    show(<PlaybookView {...view} {...laterProps} status="later" onBack={noop} />);
    expect(screen.getByText('This one comes after the first release')).toBeTruthy();
    expect(screen.queryByText('Turn on')).toBeNull();
  });

  it('on a computer, sits beside the list as the desk', () => {
    show(<PlaybookView {...view} list={listOnRows} />, 'en', 'desktop');
    expect(screen.getByText('Playbooks')).toBeTruthy();
    expect(screen.getByLabelText(`${welcome.name}. ${WELCOME_SENT} sent`)).toBeTruthy();
    expect(screen.getByText('Turn on')).toBeTruthy();
  });

  it('Home shows its numbers and who replied, and Reaches has a row for Playbooks', () => {
    const onPlaybook = vi.fn();
    show(
      <HomeView
        name="Maya"
        today="Wednesday, November 25"
        balance="$1.94"
        siteRead
        emailSent
        next="update"
        onBalance={noop}
        onNext={noop}
        playbook={{
          name: welcome.name,
          numbers: '15 sent · 1 replied · 2 skipped · 2 stopped',
          note: 'So far.',
          replied: WELCOME_WEEK.replier,
        }}
        onPlaybook={onPlaybook}
      />,
    );
    expect(screen.getByText('15 sent · 1 replied · 2 skipped · 2 stopped')).toBeTruthy();
    expect(screen.getByText('Bea replied')).toBeTruthy();
    fireEvent.click(screen.getByText('See it'));
    expect(onPlaybook).toHaveBeenCalled();
    cleanup();
    const onOpen = vi.fn();
    show(
      <SendView
        intent=""
        recent={[]}
        onIntent={noop}
        onDraft={noop}
        onOpen={noop}
        playbooks={{ help: '2 on', onOpen }}
      />,
    );
    fireEvent.click(screen.getByText('Playbooks'));
    expect(onOpen).toHaveBeenCalled();
  });

  it('every playbook scene draws, in English and Spanish, on its own frame', () => {
    const views = { ShellPlaybooksView, ShellPlaybookView } as Record<string, unknown>;
    for (const s of playbookScenes) {
      expect(s.key.startsWith('playbook-frame')).toBe(true);
      const View = views[s.view] as ((p: object) => ReactNode) | undefined;
      if (!View) continue;
      const frame = (s as { frame?: Size }).frame ?? 'phone';
      for (const locale of ['en', 'es'] as const) {
        show(<View {...(s.props as object)} />, locale, frame);
        cleanup();
      }
    }
  });
});
