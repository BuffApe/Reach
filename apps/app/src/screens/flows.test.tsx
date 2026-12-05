import { createI18n } from '@buffcore/i18n';
import { I18nProvider, useT } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fillSample, variablesOf } from '../../../../prototype/data/templates.ts';
import { duplicateOf, runningLike } from '../../../../prototype/flows-store.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { type Action, reduce } from '../../../../prototype/store.ts';
import { changed, heldBy } from '../../../../prototype/templates-store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { FlowNewView, type FlowNewViewProps } from './FlowNewView.tsx';
import { FlowPeopleView } from './FlowPeopleView.tsx';
import { FlowsView, type FlowsViewProps } from './FlowsView.tsx';
import { FlowView, type FlowViewProps } from './FlowView.tsx';
import { LookItemView, type LookItemViewProps } from './LookItemView.tsx';
import { LookView, type LookViewProps } from './LookView.tsx';
import { MoreView } from './MoreView.tsx';
import { SendView } from './SendView.tsx';
import {
  ShellFlowNewView,
  ShellFlowPeopleView,
  ShellFlowsView,
  ShellFlowView,
  ShellLookItemView,
  ShellLookView,
  ShellTemplatesView,
  ShellTemplateView,
} from './shell-flows-views.tsx';
import { SizeProvider } from './size.tsx';
import { TemplatesView, type TemplatesViewProps } from './TemplatesView.tsx';
import { TemplateView, type TemplateViewProps } from './TemplateView.tsx';

function show(
  ui: ReactNode,
  locale: 'en' | 'es' = 'en',
  size: 'phone' | 'tablet' | 'desktop' = 'phone',
) {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}
/** On a computer: the desk (SEND-13). */
const desk = (ui: ReactNode) => show(ui, 'en', 'desktop');

const noop = () => {};
const tap = (words: string) => fireEvent.click(screen.getByText(words));
const shell = { balance: '$1.99', onSelect: noop };

const flows: FlowsViewProps = {
  rows: [
    {
      id: 'welcome',
      name: 'Welcome new people',
      recipe: 'Someone joins · Send the Welcome',
      state: 'running',
    },
    {
      id: 'trial',
      name: 'Nudge a trial',
      recipe: 'A trial ends · Send the nudge',
      state: 'waiting',
    },
    { id: 'dark', name: 'Dark mode email', recipe: 'A week in · Send it', state: 'off' },
  ],
  onBack: noop,
  onOpen: noop,
  onNew: noop,
  onTemplates: noop,
};

describe('FlowsView (C-068)', () => {
  it('lists what is running, waiting and off, and opens one', () => {
    const onOpen = vi.fn();
    show(<FlowsView {...flows} onOpen={onOpen} />);
    expect(screen.getByText('Waiting for you')).toBeTruthy();
    expect(screen.getByText('Someone joins · Send the Welcome')).toBeTruthy();
    tap('Nudge a trial');
    expect(onOpen).toHaveBeenCalledWith('trial');
  });

  it('starts a new flow, opens templates, and says so when there are none', () => {
    const onNew = vi.fn();
    const onTemplates = vi.fn();
    show(<FlowsView {...flows} rows={[]} onNew={onNew} onTemplates={onTemplates} />);
    expect(screen.getByText('No flows yet')).toBeTruthy();
    tap('New flow');
    tap('Templates');
    expect(onNew).toHaveBeenCalledOnce();
    expect(onTemplates).toHaveBeenCalledOnce();
  });

  it('says it in Spanish and in the shell', () => {
    show(<FlowsView {...flows} />, 'es');
    expect(screen.getByText('Esperando por ti')).toBeTruthy();
    cleanup();
    show(<ShellFlowsView {...flows} {...shell} />);
  });

  it('is the desk on a computer: the list in its pane, New flow in its head, a hint beside it', () => {
    const onNew = vi.fn();
    const onTemplates = vi.fn();
    desk(<FlowsView {...flows} onNew={onNew} onTemplates={onTemplates} />);
    expect(screen.getByText('Pick a flow to see what it does')).toBeTruthy();
    expect(screen.getByText('Waiting for you')).toBeTruthy();
    // New flow is the pane head's quiet "+", its words read aloud.
    fireEvent.click(screen.getByRole('button', { name: 'New flow' }));
    tap('Templates');
    expect(screen.getByText('Every email, by purpose')).toBeTruthy();
    expect(onNew).toHaveBeenCalledOnce();
    expect(onTemplates).toHaveBeenCalledOnce();
    cleanup();
    desk(<FlowsView {...flows} rows={[]} />);
    expect(screen.getByText(/A flow does something for you/)).toBeTruthy();
  });

  it('shows Flows and Templates under the updates, and Layouts in More', () => {
    const onFlows = vi.fn();
    show(
      <SendView
        intent=""
        recent={[]}
        onIntent={noop}
        onDraft={noop}
        onOpen={noop}
        flows={{ help: '2 running, 1 waiting', onOpen: onFlows }}
        templates={{ onOpen: noop }}
      />,
    );
    tap('Flows');
    expect(onFlows).toHaveBeenCalledOnce();
    cleanup();
    const onLook = vi.fn();
    show(
      <MoreView
        balance="$1.99"
        address="none"
        business="Lumen Notes"
        onBalance={noop}
        onSettings={noop}
        onLook={onLook}
      />,
    );
    tap('Layouts and signatures');
    expect(onLook).toHaveBeenCalledOnce();
  });
});

const stepRow = (id: string, kind: 'when' | 'do', title: string, extra = {}) => ({
  id,
  kind,
  title,
  settings: [],
  ...extra,
});

const flow: FlowViewProps = {
  name: 'Nudge a trial',
  state: 'waiting',
  summary: 'Anyone whose trial ends without paying · about $0.0001 an email · every send checked',
  source: 'From your product: when a trial ends, last one 2 hours ago',
  connected: true,
  exit: 'Stops for anyone who pays or replies',
  counts: 'In it now 4 · Finished 14 · Replied 2',
  cost: 'About $0.0001 per email, from your balance of $1.95. 14 emails so far: about $0.0015, in your running total.',
  audience: {
    rule: "Only people who agreed to product updates and haven't asked us to stop",
    counts: '14 people got it · 1 skipped: tap to see who and why',
    skipped: ["Tomas Rivera: hasn't answered"],
  },
  hold: 'Held for Priya, Theo and Leo: no "plan name" yet.',
  steps: [
    stepRow('when', 'when', 'A trial ends without paying'),
    stepRow('mail', 'do', 'Send the Trial nudge', {
      body: 'Hi {first name}, your trial ends soon.',
      detail: 'From hello@lumennotes.example',
      canPreview: true,
    }),
    stepRow('tell', 'do', 'Tell me'),
  ],
  onBack: noop,
  onToggle: noop,
  onFix: noop,
  onSource: noop,
  onPeople: noop,
  onStep: noop,
  onCloseStep: noop,
  onPreview: noop,
  onMove: noop,
  onRemove: noop,
  onUndo: noop,
  onDismissRemoved: noop,
  onAdd: noop,
};

/** The fold row opens who, where from, when they leave and the cost. */
const openFold = () => tap('Who, where from, when they leave, and cost');

describe('FlowView (C-068, SEND-03)', () => {
  it('says what off means, and says a removed step in a toast whose Undo puts it back', () => {
    const onUndo = vi.fn();
    show(
      <FlowView
        {...flow}
        state="off"
        offNote="While it is off, nobody new gets in."
        removed="Tell me"
        onUndo={onUndo}
      />,
    );
    expect(screen.getByText(/While it is off, nobody new gets in\.$/)).toBeTruthy();
    expect(screen.getByText('Removed “Tell me”')).toBeTruthy();
    tap('Undo');
    expect(onUndo).toHaveBeenCalledOnce();
  });

  it('leads with who, cost and checks in one line, and folds the rest', () => {
    show(<FlowView {...flow} />);
    expect(
      screen.getByText(
        'Anyone whose trial ends without paying · about $0.0001 an email · every send checked',
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Stops for anyone who pays or replies')).toBeNull();
    openFold();
    // Every email adds to one running total for her account.
    expect(
      screen.getByText(/14 emails so far: about \$0\.0015, in your running total/),
    ).toBeTruthy();
    expect(screen.getByText('Stops for anyone who pays or replies')).toBeTruthy();
    expect(screen.getByText(/Only people who agreed to product updates/)).toBeTruthy();
    expect(screen.getByText("Tomas Rivera: hasn't answered")).toBeTruthy();
    tap('Show less');
    expect(screen.queryByText('Stops for anyone who pays or replies')).toBeNull();
  });

  it('says what it did since it went on, why it waits, and where people come from', () => {
    const onFix = vi.fn();
    const onSource = vi.fn();
    const onPeople = vi.fn();
    show(<FlowView {...flow} onFix={onFix} onSource={onSource} onPeople={onPeople} />);
    expect(screen.getByText('Since it went on')).toBeTruthy();
    expect(screen.getByText('In it now 4 · Finished 14 · Replied 2')).toBeTruthy();
    expect(screen.getByText(/Held for Priya, Theo and Leo/)).toBeTruthy();
    tap('Fix it');
    tap('See who is in it');
    openFold();
    fireEvent.click(screen.getByText(/when a trial ends/));
    expect(onFix).toHaveBeenCalledOnce();
    expect(onPeople).toHaveBeenCalledOnce();
    expect(onSource).toHaveBeenCalledOnce();
  });

  it('only reads while it is on: no pencil, no Add a step, and says how to change it', () => {
    show(<FlowView {...flow} hold={undefined} />);
    expect(screen.getByText('To change its steps, turn it off first.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit Send the Trial nudge' })).toBeNull();
    expect(screen.queryByText('Add a step')).toBeNull();
    // The email's opening shows its variable as a chip, never in raw braces.
    expect(screen.getByText('first name')).toBeTruthy();
    expect(screen.queryByText(/\{first name\}/)).toBeNull();
  });

  it('off, a pencil opens the step: its settings, Preview, the moves and Remove at the end', () => {
    const onStep = vi.fn();
    const onAdd = vi.fn();
    show(<FlowView {...flow} state="off" hold={undefined} onStep={onStep} onAdd={onAdd} />);
    expect(screen.queryByText('Since it went on')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Send the Trial nudge' }));
    expect(onStep).toHaveBeenCalledWith('mail');
    tap('Add a step');
    expect(onAdd).toHaveBeenCalledOnce();
    cleanup();
    const onSelect = vi.fn();
    const onPreview = vi.fn();
    const onMove = vi.fn();
    const onRemove = vi.fn();
    const onCloseStep = vi.fn();
    show(
      <FlowView
        {...flow}
        state="off"
        editing="mail"
        onPreview={onPreview}
        onMove={onMove}
        onRemove={onRemove}
        onCloseStep={onCloseStep}
        steps={[
          flow.steps[0] as FlowViewProps['steps'][number],
          stepRow('mail', 'do', 'Send the Trial nudge', {
            canPreview: true,
            settings: [
              {
                id: 'line',
                label: 'Sent from',
                options: [{ id: 'hello', label: 'hello@lumennotes.example' }],
                selected: 'hello',
                onSelect,
              },
            ],
          }),
          flow.steps[2] as FlowViewProps['steps'][number],
        ]}
      />,
    );
    tap('hello@lumennotes.example');
    expect(onSelect).toHaveBeenCalledWith('hello');
    tap('Preview');
    // What starts it stays first, so nothing moves above it.
    expect(screen.getByRole('button', { name: 'Move up' }).getAttribute('aria-disabled')).toBe(
      'true',
    );
    tap('Move down');
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    tap('Done');
    expect(onPreview).toHaveBeenCalledWith('mail');
    expect(onMove).toHaveBeenCalledWith('mail', 1);
    expect(onRemove).toHaveBeenCalledWith('mail');
    expect(onCloseStep).toHaveBeenCalledOnce();
  });

  it('says what starts it stays first, in its own sheet', () => {
    show(<FlowView {...flow} state="off" hold={undefined} editing="when" />);
    expect(screen.getByText('What starts it stays first: it can’t move or go.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
  });

  it('turns on and off, and says her product starts a transactional one', () => {
    const onToggle = vi.fn();
    show(
      <FlowView
        {...flow}
        hold={undefined}
        startedBy="Your product starts it."
        onToggle={onToggle}
      />,
    );
    fireEvent.click(screen.getByRole('switch'));
    expect(onToggle).toHaveBeenCalledOnce();
    expect(screen.getByText(/Your product starts it\./)).toBeTruthy();
  });

  it('cannot be turned on while its events are not connected', () => {
    const onToggle = vi.fn();
    const onSource = vi.fn();
    show(
      <FlowView
        {...flow}
        hold={undefined}
        state="off"
        connected={false}
        onToggle={onToggle}
        onSource={onSource}
      />,
    );
    expect(screen.getByText('Your product’s events are not connected')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch'));
    expect(onToggle).not.toHaveBeenCalled();
    tap('Connect events');
    expect(onSource).toHaveBeenCalledOnce();
  });

  it('shows who is in it, with where they are, in Spanish and in the shell', () => {
    show(<FlowView {...flow} />, 'es');
    expect(screen.getByText('Para quién, de dónde, cuándo salen y cuánto cuesta')).toBeTruthy();
    // The switch says the state it is in.
    expect(screen.getAllByText('Encendido').length).toBeGreaterThan(0);
    cleanup();
    show(<ShellFlowView {...flow} {...shell} />);
    cleanup();
    const people = { name: 'Nudge', counts: 'In it now 1', onBack: noop };
    show(
      <FlowPeopleView
        {...people}
        rows={[{ id: 'p', name: 'Priya Nair', where: 'Waiting · Thursday' }]}
      />,
    );
    expect(screen.getByText('Priya Nair')).toBeTruthy();
    cleanup();
    show(<FlowPeopleView {...people} rows={[]} />);
    expect(screen.getByText('Nobody is in it right now.')).toBeTruthy();
    cleanup();
    show(
      <FlowPeopleView
        {...people}
        rows={[]}
        groups={[{ id: 'finished', title: 'Finished', names: ['Wen Zhao'], more: 'and 37 more' }]}
      />,
    );
    expect(screen.getByText('Wen Zhao')).toBeTruthy();
    expect(screen.getByText('and 37 more')).toBeTruthy();
    cleanup();
    show(<ShellFlowPeopleView {...people} rows={[]} {...shell} />);
  });

  it('is the desk’s detail on a computer, beside the flows, its row marked', () => {
    const onOpen = vi.fn();
    const onUndo = vi.fn();
    desk(
      <FlowView
        {...flow}
        removed="Tell me"
        onUndo={onUndo}
        list={{ ...flows, open: 'trial', onOpen }}
      />,
    );
    // The pane's head names it, and the list stands beside it.
    expect(screen.getAllByText('Nudge a trial').length).toBeGreaterThan(1);
    expect(screen.getByText('What it does')).toBeTruthy();
    tap('Welcome new people');
    expect(onOpen).toHaveBeenCalledWith('welcome');
    tap('Undo');
    expect(onUndo).toHaveBeenCalledOnce();
    cleanup();
    // Without the list, a computer shows the page.
    desk(<FlowView {...flow} />);
    expect(screen.queryByText('Welcome new people')).toBeNull();
  });
});

const fresh: FlowNewViewProps = {
  templates: [{ id: 'welcome', label: 'Welcome new people', preview: 'A welcome.' }],
  selected: null,
  sentence: '',
  origin: 'none',
  steps: [],
  onBack: noop,
  onSelect: noop,
  onSentence: noop,
  onMake: noop,
  onAdd: noop,
  onStep: noop,
  onCloseStep: noop,
  onMove: noop,
  onRemove: noop,
  onUndo: noop,
  onDismissRemoved: noop,
  onConfirm: noop,
};
const matches = {
  text: '12 people match today',
  who: 'Anyone whose trial ends without paying',
  body: 'When you turn it on, these 12 people get the first email at 10:00 AM their time.',
  names: ['Hugo Lambert', 'Mei Chen'],
  more: 'and 10 more',
  rest: ['Rosa Alvarez', 'Felix Braun'],
};

function Say({ k, v }: { k: string; v: Record<string, string | number> }) {
  const t = useT();
  return <p>{t(k, v)}</p>;
}

describe('FlowNewView (C-068)', () => {
  it('says how many people match today, in both languages', () => {
    show(<Say k="app.flows.matches" v={{ count: 12 }} />);
    expect(screen.getByText('12 people match today')).toBeTruthy();
    cleanup();
    show(<Say k="app.flows.matches" v={{ count: 1 }} />);
    expect(screen.getByText('1 person matches today')).toBeTruthy();
    cleanup();
    show(<Say k="app.flows.matches" v={{ count: 12 }} />, 'es');
    expect(screen.getByText('12 personas coinciden hoy')).toBeTruthy();
    cleanup();
    show(
      <FlowNewView
        {...fresh}
        origin="template"
        selected="trial"
        steps={[stepRow('when', 'when', 'A trial ends')]}
        matches={matches}
      />,
    );
    expect(screen.getByText(/get the first email at 10:00 AM their time/)).toBeTruthy();
    expect(screen.queryByText(/Hugo Lambert/)).toBeNull();
    tap('12 people match today');
    expect(screen.getByText('Hugo Lambert and Mei Chen')).toBeTruthy();
    // "and 10 more" opens the rest, by name.
    tap('and 10 more');
    expect(screen.getByText('Hugo Lambert, Mei Chen, Rosa Alvarez, and Felix Braun')).toBeTruthy();
  });

  it('puts the steps first, then who matches and the running flow like it, each one row', () => {
    show(
      <FlowNewView
        {...fresh}
        origin="template"
        selected="receipt"
        steps={[stepRow('when', 'when', 'An order is paid')]}
        matches={{ ...matches, text: 'Nobody matches today', names: [], more: undefined }}
        duplicate={{ name: 'Receipt for every paid order', off: false, now: 0 }}
      />,
    );
    const text = document.body.textContent ?? '';
    const step = text.indexOf('An order is paid');
    expect(step).toBeGreaterThan(-1);
    expect(step).toBeLessThan(text.indexOf('Nobody matches today'));
    expect(text.indexOf('Nobody matches today')).toBeLessThan(text.indexOf('is already on'));
    // Once there are steps, the box and the templates wait behind Start again (SEND-17).
    expect(text.indexOf('Start again')).toBeLessThan(step);
    expect(screen.queryByText('Or start from a template')).toBeNull();
  });

  it('warns when a running flow does the same job, and turns that one off', () => {
    const onOff = vi.fn();
    const dup = { name: 'Receipt for every paid order', off: false, now: 0 };
    show(
      <FlowNewView
        {...fresh}
        origin="template"
        selected="receipt"
        steps={[stepRow('when', 'when', 'An order is paid')]}
        duplicate={dup}
        onDuplicateOff={onOff}
      />,
    );
    expect(screen.getByText('“Receipt for every paid order” is already on')).toBeTruthy();
    // One short row; it opens what it means and the way to turn that one off.
    expect(screen.queryByText(/each of them gets the emails from both/)).toBeNull();
    tap('“Receipt for every paid order” is already on');
    expect(screen.getByText(/each of them gets the emails from both/)).toBeTruthy();
    tap('Turn that one off');
    expect(onOff).toHaveBeenCalledOnce();
    cleanup();
    show(
      <FlowNewView
        {...fresh}
        origin="template"
        selected="trial"
        steps={[stepRow('when', 'when', 'A trial ends')]}
        duplicate={{ name: 'Follow up after a trial ends', off: true, now: 4 }}
      />,
    );
    expect(screen.getByText('“Follow up after a trial ends” is off')).toBeTruthy();
    expect(screen.getByText(/The 4 people in it wait where they are/)).toBeTruthy();
  });

  it('opens a step’s sheet, with the moves and Remove at the end, and undoes a removal', () => {
    const onStep = vi.fn();
    const onRemove = vi.fn();
    const onUndo = vi.fn();
    show(
      <FlowNewView
        {...fresh}
        origin="sentence"
        sentence="x"
        steps={[
          stepRow('when', 'when', 'A trial ends'),
          stepRow('mail', 'do', 'Send the first email'),
        ]}
        editing="mail"
        removed="Tell me"
        onStep={onStep}
        onRemove={onRemove}
        onUndo={onUndo}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit A trial ends' }));
    expect(onStep).toHaveBeenCalledWith('when');
    expect(screen.getByText('Move up')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onRemove).toHaveBeenCalledWith('mail');
    expect(screen.getByText('Removed “Tell me”')).toBeTruthy();
    tap('Undo');
    expect(onUndo).toHaveBeenCalledOnce();
  });

  it('says whom a new recipe may email, and who it skips and why on a tap', () => {
    show(
      <FlowNewView
        {...fresh}
        origin="template"
        selected="trial"
        steps={[stepRow('when', 'when', 'A trial ends')]}
        matches={matches}
        audience={{
          rule: "Only people who agreed to product updates and haven't asked us to stop",
          counts: '12 match today · 1 skipped',
          skipped: ["Tomas Rivera: hasn't answered"],
        }}
      />,
    );
    expect(screen.queryByText("Tomas Rivera: hasn't answered")).toBeNull();
    tap("Only people who agreed to product updates and haven't asked us to stop");
    expect(screen.getByText("Tomas Rivera: hasn't answered")).toBeTruthy();
  });

  it('starts from the sentence first, then a template, and starts again', () => {
    const onSelect = vi.fn();
    const onMake = vi.fn();
    show(<FlowNewView {...fresh} onSelect={onSelect} onMake={onMake} />);
    const text = document.body.textContent ?? '';
    // The sentence leads; the templates follow as rows; no "Start blank" (SEND-17).
    expect(text.indexOf('Say what should happen')).toBeLessThan(
      text.indexOf('Or start from a template'),
    );
    expect(screen.queryByText('Start blank')).toBeNull();
    tap('Welcome new people');
    expect(onSelect).toHaveBeenCalledWith('welcome');
    // "Make the steps" is the one primary, and waits for a sentence.
    tap('Make the steps');
    expect(onMake).not.toHaveBeenCalled();
    cleanup();
    show(<FlowNewView {...fresh} sentence="When a trial ends, tell me." onMake={onMake} />);
    tap('Make the steps');
    expect(onMake).toHaveBeenCalledOnce();
    cleanup();
    const onAdd = vi.fn();
    show(<FlowNewView {...fresh} templates={[]} onAdd={onAdd} />);
    expect(screen.getByText('No templates for this yet.')).toBeTruthy();
    // Step by step is the last way in, there with no templates too: it adds the first step.
    tap('Step by step');
    expect(onAdd).toHaveBeenCalledOnce();
    expect(onSelect).toHaveBeenCalledTimes(1);
    cleanup();
    show(
      <FlowNewView
        {...fresh}
        origin="sentence"
        sentence="When a trial ends, tell me."
        steps={[stepRow('when', 'when', 'A trial ends')]}
        onSelect={onSelect}
      />,
    );
    expect(screen.getByText('You said: “When a trial ends, tell me.”')).toBeTruthy();
    tap('Start again');
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('says it could not read a sentence', () => {
    show(<FlowNewView {...fresh} sentence="Make them love me." origin="cannot" />);
    expect(screen.getByText(/couldn't turn that into steps/)).toBeTruthy();
  });

  it('says Looks right for a sentence, and uses a template with one tap', () => {
    const onConfirm = vi.fn();
    show(
      <FlowNewView
        {...fresh}
        origin="sentence"
        sentence="x"
        steps={[stepRow('when', 'when', 'A trial ends')]}
        onConfirm={onConfirm}
      />,
    );
    tap('Looks right');
    expect(onConfirm).toHaveBeenCalledOnce();
    onConfirm.mockClear();
    cleanup();
    show(
      <FlowNewView
        {...fresh}
        origin="template"
        selected="welcome"
        steps={[stepRow('when', 'when', 'Someone joins')]}
        onConfirm={onConfirm}
      />,
    );
    expect(screen.getByText('From the template “Welcome new people”')).toBeTruthy();
    tap('Use this recipe');
    expect(onConfirm).toHaveBeenCalledOnce();
    cleanup();
    show(<ShellFlowNewView {...fresh} {...shell} />);
  });
});

const templates: TemplatesViewProps = {
  groups: [
    { purpose: 'sales', rows: [{ id: 'intro', name: 'Intro to a lead', last: 'Not sent yet' }] },
    {
      purpose: 'transactional',
      rows: [
        { id: 'receipt', name: 'Receipt', last: 'Your product starts it · 126 sent · last Nov 18' },
      ],
    },
  ],
  onBack: noop,
  onOpen: noop,
  onNew: noop,
};

describe('TemplatesView (C-069)', () => {
  it('groups them by purpose, says in the meta line her product starts one, and opens one', () => {
    const onOpen = vi.fn();
    const onNew = vi.fn();
    show(<TemplatesView {...templates} onOpen={onOpen} onNew={onNew} />);
    expect(screen.getByText('Receipts, codes and resets')).toBeTruthy();
    // No chip repeats the heading: the meta line says it (SEND-14).
    expect(screen.getByText('Your product starts it · 126 sent · last Nov 18')).toBeTruthy();
    tap('Receipt');
    expect(onOpen).toHaveBeenCalledWith('receipt');
    // "Add a template" is the bar's one primary.
    tap('Add a template');
    expect(onNew).toHaveBeenCalledOnce();
  });

  it('is the desk on a computer: the list in its pane, Add in its head, a hint beside it', () => {
    const onNew = vi.fn();
    desk(<TemplatesView {...templates} onNew={onNew} />);
    expect(screen.getByText('Pick a template to see it as it arrives')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add a template' }));
    expect(onNew).toHaveBeenCalledOnce();
  });

  it('shows in Spanish and in the shell', () => {
    show(<TemplatesView {...templates} />, 'es');
    expect(screen.getByText('Ventas')).toBeTruthy();
    cleanup();
    show(<ShellTemplatesView {...templates} {...shell} />);
  });
});

const template: TemplateViewProps = {
  name: 'Receipt',
  subject: 'Your receipt',
  body: 'Hi {first name}, you paid {order total}.',
  variables: [
    { name: 'first name', state: 'filled', value: 'Dana' },
    { name: 'order total', state: 'filled', value: '$24.00' },
  ],
  line: 'billing@lumennotes.example',
  facts: {
    who: 'The customer, when your product tells us an order was paid',
    link: 'Connected. It last told us something 6 minutes ago.',
    connected: true,
    cost: 'About $0.01 per email, paid from your balance of $20.00.',
  },
  usedBy: 'Receipt for every paid order',
  email: {
    name: 'Lumen Notes',
    style: 'bold',
    logo: true,
    signature: 'Maya · Lumen Notes',
    address: '12 Main Street, Brooklyn',
    unsubscribe: 'Choose what you hear about',
    host: 'Sent with BuffApe Reach',
  },
  saveNote: 'Live for Receipt for every paid order as soon as you save. You can go back.',
  versions: [
    { n: 1, at: 'Oct 5, 2026', current: false },
    { n: 2, at: 'Nov 2, 2026', current: true },
  ],
  previewSubject: 'Your receipt',
  me: 'maya@example.com',
  tested: false,
  changed: false,
  onBack: noop,
  onSubject: noop,
  onBody: noop,
  onTest: noop,
  onUse: noop,
  onSave: noop,
};

describe('TemplateView (C-069)', () => {
  it('says who gets a transactional one and when, whether her product is connected, and the cost', () => {
    show(<TemplateView {...template} />);
    expect(
      screen.getByText(/The customer, when your product tells us an order was paid/),
    ).toBeTruthy();
    // The words she edits come first; how it works opens on one line.
    expect(screen.queryByText(/Connected\. It last told us/)).toBeNull();
    tap('How this email works');
    expect(screen.getByText(/Connected\. It last told us/)).toBeTruthy();
    expect(screen.getByText(/paid from your balance/)).toBeTruthy();
    expect(screen.getAllByText(/^billing@lumennotes\.example/).length).toBeGreaterThan(0);
    expect(screen.getByText(/a way to choose what they hear about/)).toBeTruthy();
    expect(screen.getByText('Receipt for every paid order')).toBeTruthy();
    // What saving does is one caption by Save (SEND-15).
    expect(screen.getByText(/as soon as you save\. You can go back\./)).toBeTruthy();
  });

  it('leads with the email as it arrives, sends a test, and goes back to a version', () => {
    const onTest = vi.fn();
    const onUse = vi.fn();
    show(<TemplateView {...template} onTest={onTest} onUse={onUse} />);
    tap('Send a test to me');
    tap('Use this one');
    expect(onTest).toHaveBeenCalledOnce();
    expect(onUse).toHaveBeenCalledWith(1);
    // The preview leads, always shown: each value its chip, never raw braces (SEND-15).
    const text = document.body.textContent ?? '';
    expect(text.indexOf('Dana')).toBeLessThan(text.indexOf('Send a test to me'));
    expect(text).not.toMatch(/\{first name\}/);
    expect(screen.getByText('$24.00')).toBeTruthy();
    expect(screen.getByText('Maya · Lumen Notes')).toBeTruthy();
    expect(screen.getByText('12 Main Street, Brooklyn')).toBeTruthy();
    expect(screen.getByText('Choose what you hear about')).toBeTruthy();
    // The version in use says so as a word, never a chip.
    expect(screen.getByText('In use')).toBeTruthy();
    cleanup();
    show(<TemplateView {...template} tested />);
    expect(screen.getByText('Test sent')).toBeTruthy();
  });

  it('reads her words as words, and opens one as a quiet field on a tap', () => {
    const onBody = vi.fn();
    const onSubject = vi.fn();
    show(<TemplateView {...template} onBody={onBody} onSubject={onSubject} />);
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'What it says' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Hi {first name}.' } });
    expect(onBody).toHaveBeenCalledWith('Hi {first name}.');
    cleanup();
    // A new one, with nothing written yet, starts open.
    show(<TemplateView {...template} subject="" body="" variables={[]} onSubject={onSubject} />);
    expect(screen.getAllByRole('textbox').length).toBe(2);
    cleanup();
    // While she writes, the body is the field that grows, words and all (C-134).
    show(<TemplateView {...template} writing />);
    expect(screen.getByDisplayValue(template.body).tagName).toBe('TEXTAREA');
  });

  it('is the desk’s detail on a computer, beside the templates, with Save at its end', () => {
    const onOpen = vi.fn();
    const onSave = vi.fn();
    desk(
      <TemplateView
        {...template}
        changed
        onSave={onSave}
        list={{ ...templates, open: 'receipt', onOpen }}
      />,
    );
    tap('Intro to a lead');
    expect(onOpen).toHaveBeenCalledWith('intro');
    tap('Save as a new version');
    expect(onSave).toHaveBeenCalledOnce();
    expect(screen.getByText(/as soon as you save/)).toBeTruthy();
  });

  it('says what saved, and goes back to the last version', () => {
    const onUse = vi.fn();
    show(<TemplateView {...template} saved={{ n: 3, back: 2 }} onUse={onUse} />);
    expect(screen.getByText('Saved as version 3, and live now')).toBeTruthy();
    tap('Go back to version 2');
    expect(onUse).toHaveBeenCalledWith(2);
  });

  it('offers a word for an empty value, and a name for her own template', () => {
    const onFallback = vi.fn();
    const onName = vi.fn();
    show(
      <TemplateView
        {...template}
        variables={[{ name: 'plan name', state: 'empty', value: '', source: 'From the person' }]}
        heldText="Empty for 3 real people."
        fallback=""
        onFallback={onFallback}
        onName={onName}
      />,
    );
    expect(screen.getByText('Empty for 3 real people.')).toBeTruthy();
    expect(screen.getByText('From the person')).toBeTruthy();
    // No labels: each field says what it holds inside it (SEND-15).
    expect(screen.getByPlaceholderText('If it is empty, use this word')).toBeTruthy();
    expect(screen.getByPlaceholderText('Name')).toBeTruthy();
    // An empty one is the chip, with what it means read aloud.
    expect(screen.getByLabelText('plan name: No value, so sends wait')).toBeTruthy();
  });

  it('holds the send and names an empty or unknown variable', () => {
    show(
      <TemplateView {...template} variables={[{ name: 'plan name', state: 'empty', value: '' }]} />,
    );
    expect(screen.getByText('A send would be held')).toBeTruthy();
    cleanup();
    show(
      <TemplateView
        {...template}
        variables={[{ name: 'total', state: 'unknown', value: '' }]}
        facts={
          template.facts
            ? { ...template.facts, connected: false, link: 'Not connected.' }
            : undefined
        }
      />,
    );
    expect(screen.getByText(/is not a variable we know/)).toBeTruthy();
    expect(screen.getByText('Your product isn’t connected')).toBeTruthy();
  });

  it('saves a new version only when something changed', () => {
    const onSave = vi.fn();
    show(<TemplateView {...template} onSave={onSave} />);
    tap('Save as a new version');
    expect(onSave).not.toHaveBeenCalled();
    cleanup();
    show(<TemplateView {...template} changed onSave={onSave} />);
    tap('Save as a new version');
    expect(onSave).toHaveBeenCalledOnce();
    cleanup();
    show(<TemplateView {...template} />, 'es');
    expect(screen.getByText('Guardar como versión nueva')).toBeTruthy();
  });

  it('shows in the shell', () => {
    show(<ShellTemplateView {...template} {...shell} />);
  });
});

const look: LookViewProps = {
  layouts: [
    {
      id: 'layout-main',
      name: 'Lumen Notes',
      help: 'lumennotes.example · 3 addresses',
      style: 'bold',
    },
    { id: 'layout-plain', name: 'Plain', help: 'Your emails until your own address is ready' },
  ],
  signatures: [
    { id: 'sig-maya', name: 'Maya Torres', help: 'Maya · Every email you send' },
    {
      id: 'sig-support',
      name: 'support@lumennotes.example',
      help: 'The Lumen Notes team',
      mark: 'Lumen Notes',
    },
  ],
  onBack: noop,
  onOpen: noop,
};

const item: LookItemViewProps = {
  kind: 'layout',
  name: 'Lumen Notes',
  style: 'bold',
  logo: true,
  logoFrom: 'site',
  logoFile: 'lumen-notes-mark.png',
  brand: 'Lumen Notes',
  signature: 'Maya · Lumen Notes',
  usedBy: 'lumennotes.example · 3 addresses',
  saveNote: 'Changes every email from the three addresses from now on. You can go back.',
  address: '12 Main Street, Brooklyn',
  onBack: noop,
  onName: noop,
  onStyle: noop,
  onLogo: noop,
  onLogoFrom: noop,
  onSignature: noop,
  onSave: noop,
};

describe('layouts and signatures (C-088)', () => {
  it('lists layouts and signatures, and opens one', () => {
    const onOpen = vi.fn();
    show(<LookView {...look} onOpen={onOpen} />);
    tap('The Lumen Notes team');
    expect(onOpen).toHaveBeenCalledWith('sig-support');
    // Each row is one line, led by its picture: a face, or the workspace's mark (SEND-16).
    expect(screen.getByLabelText('Maya Torres')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Plain, Your emails until your own address is ready' }),
    ).toBeTruthy();
    cleanup();
    show(<LookView {...look} />, 'es');
    expect(screen.getByText('Firmas')).toBeTruthy();
    cleanup();
    show(<ShellLookView {...look} {...shell} />);
  });

  it('shows a layout in a sample email with the footer, and saves a change', () => {
    const onSave = vi.fn();
    const onStyle = vi.fn();
    show(<LookItemView {...item} changed onSave={onSave} onStyle={onStyle} />);
    expect(screen.getByText('12 Main Street, Brooklyn')).toBeTruthy();
    expect(screen.getByText('Sent with BuffApe Reach')).toBeTruthy();
    tap('Soft');
    expect(onStyle).toHaveBeenCalledWith('soft');
    tap('Save');
    expect(onSave).toHaveBeenCalledOnce();
  });

  it('says when her postal address is missing, with a way to add it', () => {
    const onAddress = vi.fn();
    show(<LookItemView {...item} address="" onAddress={onAddress} />);
    expect(screen.getByText('Your postal address is missing')).toBeTruthy();
    // Why, in one line, never a box (SEND-16).
    expect(
      screen.getByText('The law asks for it in marketing email. A PO box works.'),
    ).toBeTruthy();
    tap('Add your address');
    expect(onAddress).toHaveBeenCalledOnce();
  });

  it('describes each frame, names where the logo comes from, and changes it', () => {
    const onLogoFrom = vi.fn();
    show(<LookItemView {...item} onLogoFrom={onLogoFrom} />);
    expect(screen.getByText('A strong colored bar across the top.')).toBeTruthy();
    // Each explanation is one caption (SEND-16).
    expect(screen.getByText('Colors come from your site profile.')).toBeTruthy();
    expect(screen.getByText('From your site profile')).toBeTruthy();
    // The sample email draws the logo itself: her initials, from her site profile.
    expect(screen.getByLabelText('Your logo, from your site profile')).toBeTruthy();
    expect(screen.getByText(/Changes every email from/)).toBeTruthy();
    expect(screen.getByText(/a way to choose what they hear about/)).toBeTruthy();
    // The page says which addresses it frames, in one line under its name.
    expect(screen.getByText('lumennotes.example · 3 addresses')).toBeTruthy();
    tap('Use a different logo');
    expect(onLogoFrom).toHaveBeenCalledOnce();
    cleanup();
    // A picked file shows as that file, in the email and under the switch.
    show(<LookItemView {...item} logoFrom="file" />);
    expect(screen.getByLabelText('lumen-notes-mark.png')).toBeTruthy();
    expect(screen.getByText('lumen-notes-mark.png, a file you picked')).toBeTruthy();
  });

  it('edits a signature, says it saved and goes back, in the shell too', () => {
    const onUndo = vi.fn();
    show(
      <LookItemView
        {...item}
        kind="signature"
        name="support@lumennotes.example"
        signature={'The Lumen Notes team\nWe read every reply.'}
        saved
        onUndo={onUndo}
      />,
    );
    expect(screen.getByText('Saved')).toBeTruthy();
    // Named for how it signs, its address one line under the name (SEND-16).
    expect(screen.getAllByText('The Lumen Notes team').length).toBeGreaterThan(0);
    expect(screen.getByText('support@lumennotes.example')).toBeTruthy();
    // The sample email is from the business, and the support@ line is not said under every field.
    expect(screen.getAllByText('Lumen Notes').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Emails from support@ end with this/)).toBeNull();
    tap('Go back to the last signature');
    expect(onUndo).toHaveBeenCalledOnce();
    cleanup();
    show(<ShellLookItemView {...item} {...shell} />);
  });
});

describe('flows, templates and look in the prototype', () => {
  const play = (page: ReturnType<typeof seed>, ...actions: Action[]) =>
    actions.reduce(reduce, page);

  it('starts with a few flows, or none', () => {
    const few = seed('flows-few');
    expect(few.screen).toBe('flows');
    expect(few.reaches.flows.list.map((f) => f.status)).toEqual([
      'running',
      'running',
      'running',
      'waiting',
      'off',
    ]);
    expect(seed('flows-none').reaches.flows.list).toEqual([]);
    expect(seed('flow-running').screen).toBe('flow');
    expect(seed('flow-off').reaches.flows.open).toBe('trial');
  });

  it('turns a flow on and off, a waiting one keeps waiting, and one without events stays off', () => {
    const off = seed('flow-off');
    const status = (p: typeof off, id: string) =>
      p.reaches.flows.list.find((f) => f.id === id)?.status;
    expect(status(off, 'trial')).toBe('off');
    expect(status(play(off, { type: 'flows-on' }), 'trial')).toBe('waiting');
    const welcome = play(seed('flow-running'), { type: 'flows-off' }, { type: 'flows-on' });
    expect(status(welcome, 'welcome')).toBe('running');
    const unconnected = seed('flow-unconnected');
    expect(unconnected.reaches.flows.open).toBe('dark');
    expect(status(play(unconnected, { type: 'flows-on' }), 'dark')).toBe('off');
    const trial = seed('flow-waiting');
    const flowOf = (p: typeof trial) => p.reaches.flows.list.find((f) => f.id === 'trial');
    expect(flowOf(play(trial, { type: 'flows-off' }))?.status).toBe('off');
    expect(flowOf(play(trial, { type: 'flows-off' }, { type: 'flows-on' }))?.status).toBe(
      'waiting',
    );
  });

  it('opens, changes, moves, adds and removes a step by hand, and undoes a removal', () => {
    const open = seed('flow-running');
    const steps = (p: typeof open) =>
      p.reaches.flows.list.find((f) => f.id === 'welcome')?.steps ?? [];
    // A new recipe's steps open in place too, with the same settings.
    const editing = seed('flow-editing');
    expect(editing.screen).toBe('flow-new');
    expect(editing.reaches.flows.stepOpen).toBe('mail');
    const who = play(editing, { type: 'flows-set', step: 'tell', key: 'who', value: 'sam' });
    expect(who.reaches.flows.draft.at(-1)?.who).toBe('sam');
    // The sentence's "email them twice" is two different emails with a wait between:
    // the first says the trial ended, the second follows up.
    expect(
      editing.reaches.flows.draft.filter((x) => x.act === 'send').map((x) => x.template),
    ).toEqual(['trial-nudge', 'trial-follow-up']);
    expect(editing.reaches.flows.draft.map((x) => x.act ?? x.kind)).toEqual([
      'when',
      'send',
      'wait',
      'send',
      'tell',
    ]);
    const gone = play(editing, { type: 'flows-remove', step: 'wait' });
    expect(gone.reaches.flows.draft).toHaveLength(4);
    expect(gone.reaches.flows.removed?.step.id).toBe('wait');
    const back = play(gone, { type: 'flows-undo-remove' });
    expect(back.reaches.flows.draft[2]?.id).toBe('wait');
    expect(back.reaches.flows.removed).toBeNull();
    // Off, the open flow's steps open their sheets and change their own settings.
    const stepOpen = seed('flow-step-send');
    expect(stepOpen.reaches.flows.stepOpen).toBe('mail');
    expect(steps(stepOpen).length).toBe(3);
    expect(stepOpen.reaches.flows.list.find((f) => f.id === 'welcome')?.status).toBe('off');
    expect(play(stepOpen, { type: 'flows-step-close' }).reaches.flows.stepOpen).toBe('');
    const removed = play(stepOpen, { type: 'flows-remove', step: 'tell' });
    expect(removed.reaches.flows.removed?.step.id).toBe('tell');
    // The toast left by itself, and its Undo with it.
    expect(play(removed, { type: 'flows-removed-seen' }).reaches.flows.removed).toBeNull();
    const set = play(stepOpen, {
      type: 'flows-set',
      step: 'mail',
      key: 'line',
      value: 'support@lumennotes.example',
    });
    expect(steps(set)[1]?.line).toBe('support@lumennotes.example');
    expect(set.reaches.flows.edited).toBe(true);
    expect(seed('flow-step-wait').reaches.flows.stepOpen).toBe('wait');
    expect(seed('flow-people').screen).toBe('flow-people');
    expect(steps(play(open, { type: 'flows-move', step: 'mail', delta: -1 }))[0]?.id).toBe('mail');
    expect(steps(play(open, { type: 'flows-move', step: 'when', delta: -1 }))[0]?.id).toBe('when');
    expect(steps(play(open, { type: 'flows-remove', step: 'tell' }))).toHaveLength(2);
    expect(steps(play(open, { type: 'flows-add', act: 'tell' }))).toHaveLength(4);
  });

  it('turns a sentence into a recipe she checks, and makes it with its two emails', () => {
    const made = seed('flow-sentence');
    expect(made.screen).toBe('flow-new');
    expect(made.reaches.flows.origin).toBe('sentence');
    const done = play(made, { type: 'flows-confirm' });
    expect(done.screen).toBe('flow');
    expect(done.reaches.flows.list.at(-1)?.status).toBe('off');
    expect(done.reaches.flows.list).toHaveLength(6);
    // Who it would include today is shown before it is made, checked against consent: of the 12
    // whose trial ended, the 10 who agreed to product updates. Each send has its own email.
    expect(made.reaches.flows.matches).toBe(10);
    const made2 = done.reaches.flows.list.at(-1);
    expect(made2?.steps.filter((x) => x.act === 'send').map((x) => x.template)).toEqual([
      'trial-nudge',
      'trial-follow-up',
    ]);
    expect(made2?.steps.some((x) => x.kind === 'decide')).toBe(false);
    expect(made2?.source.connected).toBe(true);
  });

  it('warns that the trial flow is on, and turns it off so people get one set of emails', () => {
    const made = seed('flow-sentence');
    expect(duplicateOf(made.reaches.flows)?.id).toBe('trial');
    const off = play(made, { type: 'flows-duplicate-off' });
    const trial = off.reaches.flows.list.find((f) => f.id === 'trial');
    expect(trial?.status).toBe('off');
    // The banner stays, now saying it is off and what happens to the people in it.
    expect(duplicateOf(off.reaches.flows)?.id).toBe('trial');
    const done = play(off, { type: 'flows-confirm' });
    const mine = done.reaches.flows.list.at(-1);
    expect(mine && runningLike(done.reaches.flows, mine)).toBeUndefined();
    // Made without turning the old one off, the new flow says the old one is still on.
    const both = play(made, { type: 'flows-confirm' });
    const again = both.reaches.flows.list.at(-1);
    expect(again && runningLike(both.reaches.flows, again)?.id).toBe('trial');
    // A receipt like the running one warns too.
    const receipt = play(seed('flow-new'), { type: 'flows-pick', id: 'receipt' });
    expect(duplicateOf(receipt.reaches.flows)?.id).toBe('receipt');
  });

  it('says when it cannot read a sentence, and starts from a template or blank', () => {
    expect(seed('flow-cannot').reaches.flows.origin).toBe('cannot');
    const empty = play(seed('flow-new'), { type: 'flows-make' });
    expect(empty.reaches.flows.origin).toBe('none');
    const template = seed('flow-template');
    expect(template.reaches.flows.draft).toHaveLength(3);
    // A welcome reaches only people who sign up from now on, so nobody matches before it is on.
    expect(template.reaches.flows.matches).toBe(0);
    expect(play(template, { type: 'flows-confirm' }).reaches.flows.list).toHaveLength(6);
    expect(play(template, { type: 'flows-pick', id: null }).reaches.flows.draft).toEqual([]);
  });

  it('opens the template a held flow names', () => {
    const fixed = play(seed('flow-waiting'), { type: 'flows-fix' });
    expect(fixed.screen).toBe('template');
    expect(fixed.reaches.tpl.open).toBe('trial-nudge');
    expect(heldBy(fixed.reaches.tpl)).toBe('plan name');
    const edited = play(fixed, {
      type: 'tpl-body',
      text: 'Hi {first name}, your trial ends soon.',
    });
    expect(heldBy(edited.reaches.tpl)).toBeUndefined();
  });

  it('reads variables and fills them from sample data', () => {
    expect(variablesOf('Hi {first name} {first name} {total}').map((v) => v.state)).toEqual([
      'filled',
      'unknown',
    ]);
    expect(variablesOf('{plan name}')[0]?.state).toBe('empty');
    expect(fillSample('Hi {first name}, {plan name}')).toBe('Hi Dana, {plan name}');
  });

  it('keeps each save as a version she can go back to', () => {
    const receipt = seed('template-receipt');
    expect(receipt.screen).toBe('template');
    expect(changed(receipt.reaches.tpl)).toBe(false);
    expect(play(receipt, { type: 'tpl-save' }).reaches.tpl.saved).toEqual({});
    const saved = seed('template-versions');
    expect(saved.reaches.tpl.current.receipt).toBe(3);
    const back = play(saved, { type: 'tpl-use', n: 1 });
    expect(back.reaches.tpl.current.receipt).toBe(1);
    expect(back.reaches.tpl.body).toBe('Hi {first name}, thanks. You paid {order total}.');
    expect(play(saved, { type: 'tpl-use', n: 9 }).reaches.tpl.current.receipt).toBe(3);
    expect(play(saved, { type: 'tpl-subject', text: 'Thanks' }).reaches.tpl.subject).toBe('Thanks');
  });

  it('previews and sends a test to herself', () => {
    expect(seed('template-preview').reaches.tpl.preview).toBe(true);
    expect(seed('template-tested').reaches.tpl.tested).toBe(true);
    const edited = play(seed('template-tested'), { type: 'tpl-body', text: 'x' });
    expect(edited.reaches.tpl.tested).toBe(false);
    expect(seed('templates-list').screen).toBe('templates');
  });

  it('edits a layout and a signature, and saves each', () => {
    const layout = seed('look-layout');
    expect(layout.screen).toBe('look-item');
    const saved = play(
      layout,
      { type: 'look-name', text: 'Mine' },
      { type: 'look-color', color: 'soft' },
      { type: 'look-logo' },
      { type: 'look-save' },
    );
    expect(saved.reaches.look.layouts['layout-main']).toEqual({
      name: 'Mine',
      color: 'soft',
      logo: false,
      logoFrom: 'site',
    });
    // Going back restores what it was before the save.
    const undone = play(saved, { type: 'look-undo' });
    expect(undone.reaches.look.layouts['layout-main']?.name).toBe('Lumen Notes');
    expect(undone.reaches.look.name).toBe('Lumen Notes');
    expect(undone.reaches.look.justSaved).toBe(false);
    expect(
      play(layout, { type: 'look-name', text: ' ' }, { type: 'look-save' }).reaches.look.layouts,
    ).toEqual({});
    expect(seed('look-saved').reaches.look.justSaved).toBe(true);
    const sig = seed('look-signature');
    const signed = play(sig, { type: 'look-body', text: 'The team' }, { type: 'look-save' });
    expect(signed.reaches.look.signatures['sig-support']).toBe('The team');
    expect(
      play(sig, { type: 'look-body', text: '' }, { type: 'look-save' }).reaches.look.signatures,
    ).toEqual({});
    expect(seed('look').screen).toBe('look');
  });
});
