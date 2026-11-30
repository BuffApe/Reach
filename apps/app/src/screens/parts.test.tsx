import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DialShowcase } from '../../../../design/components/Dial.showcase.tsx';
import { AiRecordRow, Dial, type DialProps } from '../../../../design/components/Dial.tsx';
import { DraftCardShowcase } from '../../../../design/components/DraftCard.showcase.tsx';
import { DraftCard, type DraftCardProps } from '../../../../design/components/DraftCard.tsx';
import { GateRowShowcase } from '../../../../design/components/GateRow.showcase.tsx';
import { GateRow, type GateRowProps } from '../../../../design/components/GateRow.tsx';
import { RecipeShowcase } from '../../../../design/components/Recipe.showcase.tsx';
import {
  Recipe,
  type RecipeProps,
  type RecipeStep,
  RemovedToast,
} from '../../../../design/components/Recipe.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

const noop = () => {};
const tap = (words: string) => fireEvent.click(screen.getByText(words));
const press = (name: string) =>
  fireEvent.click(screen.getAllByRole('button', { name })[0] as Element);

const gate: GateRowProps = {
  reached: '287 of 300 people',
  skipped: "13 haven't agreed.",
  cost: '$1.26',
  checks: [
    { id: 'a', label: 'Consent and topic', status: 'pass' },
    {
      id: 'b',
      label: 'Quiet hours',
      status: 'warning',
      detail: 'Arrives at 2 AM.',
      fixLabel: 'Send at 9 AM',
    },
  ],
  words: {
    clear: 'All clear',
    warning: 'Check this first',
    blocked: 'Fix this to send',
    checking: 'Checking',
    notEnough: "Your balance doesn't cover this.",
    topUp: 'Add balance',
  },
};

describe('GateRow', () => {
  it('says who it reaches, who it skips and what it costs', () => {
    show(<GateRow {...gate} />);
    expect(screen.getByText('287 of 300 people')).toBeTruthy();
    expect(screen.getByText("13 haven't agreed.")).toBeTruthy();
    expect(screen.getByText('$1.26')).toBeTruthy();
  });

  it('says all clear when every check passes, in one line with no check listed', () => {
    show(<GateRow {...gate} checks={[{ id: 'a', label: 'Consent', status: 'pass' }]} />);
    expect(screen.getByText('All clear')).toBeTruthy();
    expect(screen.queryByText('Consent')).toBeNull();
  });

  it('warns, and offers the fix for the check', () => {
    const onFix = vi.fn();
    const checks = gate.checks.map((c) => (c.status === 'warning' ? { ...c, onFix } : c));
    show(<GateRow {...gate} checks={checks} />);
    expect(screen.getByText('Check this first')).toBeTruthy();
    expect(screen.getByText('Arrives at 2 AM.')).toBeTruthy();
    tap('Send at 9 AM');
    expect(onFix).toHaveBeenCalledOnce();
  });

  it('says it is blocked when one check is blocked', () => {
    const checks = [{ id: 'u', label: 'Unsubscribe link', status: 'blocked' as const }];
    show(<GateRow {...gate} checks={checks} />);
    expect(screen.getByText('Fix this to send')).toBeTruthy();
  });

  it('says the balance is short, and offers to add some', () => {
    const onTopUp = vi.fn();
    show(<GateRow {...gate} notEnough onTopUp={onTopUp} />);
    tap('Add balance');
    expect(onTopUp).toHaveBeenCalledOnce();
  });

  it('heads a short balance as a warning, never all clear (SEND-20)', () => {
    const pass = [{ id: 'a', label: 'Consent', status: 'pass' as const }];
    show(<GateRow {...gate} checks={pass} notEnough onTopUp={noop} />);
    expect(screen.getByText('Check this first')).toBeTruthy();
    expect(screen.queryByText('All clear')).toBeNull();
    expect(screen.getByText("Your balance doesn't cover this.")).toBeTruthy();
  });

  it('says it is checking, and shows no results yet', () => {
    show(<GateRow {...gate} checking />);
    expect(screen.getByText('Checking')).toBeTruthy();
    expect(screen.queryByText('Quiet hours')).toBeNull();
  });
});

const draft: DraftCardProps = {
  state: 'ready',
  draft: "Sorry about that. I'm looking at your export now.",
  confidenceLabel: 'Very sure',
  confidence: 'high',
  why: 'From your export help page',
  style: 'Support: clear and patient',
  primaryLabel: 'Use this draft',
  onPrimary: noop,
  secondaryLabel: 'Edit first',
  onSecondary: noop,
  words: {
    title: 'Draft from Reach',
    drafting: 'Writing a draft…',
    unsure: "Not sure, so it's left to you.",
    edited: 'Edited',
    used: "It's in your reply.",
    sent: 'Sent.',
    undone: 'Undone.',
    undo: 'Undo',
  },
};

describe('DraftCard', () => {
  it('shows the draft, how sure, why and the style, with Use this draft and Edit first', () => {
    const onPrimary = vi.fn();
    const onSecondary = vi.fn();
    show(<DraftCard {...draft} onPrimary={onPrimary} onSecondary={onSecondary} />);
    expect(screen.getByText("Sorry about that. I'm looking at your export now.")).toBeTruthy();
    expect(screen.getByText('Very sure')).toBeTruthy();
    expect(screen.getByText('From your export help page')).toBeTruthy();
    expect(screen.getByText('Support: clear and patient')).toBeTruthy();
    tap('Use this draft');
    tap('Edit first');
    expect(onPrimary).toHaveBeenCalledOnce();
    expect(onSecondary).toHaveBeenCalledOnce();
  });

  it('keeps each dot on the line of the word before it, so no wrapped line starts with one', () => {
    const { container } = show(<DraftCard {...draft} />);
    const words = container.textContent ?? '';
    expect(words).toContain('From your export help page · Support');
    expect(words).toContain('patient · Very sure');
  });

  it('says it is drafting, with no draft or actions yet', () => {
    show(<DraftCard {...draft} state="drafting" />);
    expect(screen.getByText('Writing a draft…')).toBeTruthy();
    expect(screen.queryByText('Use this draft')).toBeNull();
  });

  it('leaves it to the person when it is not sure', () => {
    show(<DraftCard {...draft} state="unsure" secondaryLabel="Write it yourself" />);
    expect(screen.getByText("Not sure, so it's left to you.")).toBeTruthy();
    expect(screen.queryByText('Use this draft')).toBeNull();
    expect(screen.queryByText("Sorry about that. I'm looking at your export now.")).toBeNull();
    expect(screen.getByText('Write it yourself')).toBeTruthy();
  });

  it('says a draft was edited', () => {
    show(<DraftCard {...draft} state="edited" />);
    expect(screen.getByText('Edited')).toBeTruthy();
  });

  it('says it went into the reply, and takes it back with undo', () => {
    const onUndo = vi.fn();
    show(<DraftCard {...draft} state="used" onUndo={onUndo} />);
    expect(screen.getByText("It's in your reply.")).toBeTruthy();
    expect(screen.queryByText("Sorry about that. I'm looking at your export now.")).toBeNull();
    tap('Undo');
    expect(onUndo).toHaveBeenCalledOnce();
  });

  it('says it was sent and takes it back with undo, then says it was undone', () => {
    const onUndo = vi.fn();
    const first = show(<DraftCard {...draft} state="sent" onUndo={onUndo} />);
    tap('Undo');
    expect(onUndo).toHaveBeenCalledOnce();
    first.unmount();
    show(<DraftCard {...draft} state="undone" />);
    expect(screen.getByText('Undone.')).toBeTruthy();
  });
});

const dial: DialProps = {
  label: 'Pricing questions',
  options: [
    { id: 'off', label: 'Off', help: 'Does nothing.' },
    { id: 'suggest', label: 'Suggest', help: 'It writes a draft.' },
    { id: 'ask', label: 'Ask first', help: 'It waits for your OK.' },
    { id: 'alone', label: 'Alone', help: 'It sends by itself.' },
  ],
  value: 'suggest',
  onChange: noop,
};

describe('Dial', () => {
  it('shows four settings, says what the chosen one means, and changes it', () => {
    const onChange = vi.fn();
    show(<Dial {...dial} onChange={onChange} />);
    expect(screen.getByText('It writes a draft.')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Ask first' }));
    expect(onChange).toHaveBeenCalledWith('ask');
    expect(screen.getByRole('radio', { name: 'Suggest' }).getAttribute('aria-checked')).toBe(
      'true',
    );
  });

  it('cannot be turned to a locked setting or one that comes later, and says why', () => {
    const onChange = vi.fn();
    const options = dial.options.map((o) =>
      o.id === 'ask'
        ? { ...o, blocked: 'locked' as const, blockedLabel: 'Locked' }
        : o.id === 'alone'
          ? { ...o, blocked: 'later' as const, blockedLabel: 'Later' }
          : o,
    );
    show(
      <Dial
        {...dial}
        bare
        options={options}
        lockedNote="Stays with a person: a draft at most."
        onChange={onChange}
      />,
    );
    expect(screen.getByText('Stays with a person: a draft at most.')).toBeTruthy();
    expect(screen.getByText('Later')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Alone, Later' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Ask first, Locked' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows what the AI would have done, and the offer to turn it up', () => {
    const onOffer = vi.fn();
    show(
      <Dial
        {...dial}
        hintLabel="What the AI would have done"
        hint="It would have replied with the pricing page."
        offer="20 of 20 approved unchanged."
        offerAction="Turn it up"
        onOffer={onOffer}
      />,
    );
    expect(screen.getByText('It would have replied with the pricing page.')).toBeTruthy();
    tap('Turn it up');
    expect(onOffer).toHaveBeenCalledOnce();
  });
});

describe('AiRecordRow', () => {
  it('leads with the face and name, says what it did and cost, opens its mail, and puts back', () => {
    const onUndo = vi.fn();
    const onPress = vi.fn();
    show(
      <AiRecordRow
        name="Ledgerly"
        what="Filed in Done"
        used="A payout notice."
        cost="$0.0002"
        time="4:03 AM"
        status="done"
        icon="inbox"
        statusLabel="Filed"
        onPress={onPress}
        undoLabel="Put it back"
        onUndo={onUndo}
      />,
    );
    expect(screen.getByText('Ledgerly')).toBeTruthy();
    expect(screen.getByText('$0.0002 · 4:03 AM')).toBeTruthy();
    // On a phone Put it back takes the result's slot: the word isn't shown beside it.
    expect(screen.queryByText('Filed')).toBeNull();
    tap('Put it back');
    expect(onUndo).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: /Ledgerly\. Filed in Done/ }));
    expect(onPress).toHaveBeenCalledOnce();
  });

  it('says no result word where what it did already says it', () => {
    show(
      <AiRecordRow
        name="Priya Nair"
        what="Sorted as a sales lead"
        used="Asks about seats."
        cost="$0.0002"
        time="8:02 AM"
        status="done"
        icon="tag"
      />,
    );
    expect(screen.getByText('Sorted as a sales lead')).toBeTruthy();
    expect(screen.queryByText('Sorted')).toBeNull();
  });

  it('on a computer, Put it back sits at the row’s end', () => {
    const onUndo = vi.fn();
    show(
      <AiRecordRow
        name="Ledgerly"
        what="Filed in Done"
        used="A payout notice."
        cost="$0.0002"
        time="4:03 AM"
        status="done"
        icon="inbox"
        density="desk"
        undoLabel="Put it back"
        onUndo={onUndo}
      />,
    );
    tap('Put it back');
    expect(onUndo).toHaveBeenCalledOnce();
  });

  it('on a computer, one line; what waits on a person, with no undo and nothing to open', () => {
    show(
      <AiRecordRow
        name="Rosa Lindqvist"
        what="Wasn’t sure what it is"
        used="A school asking."
        cost="$0.0002"
        time="7:36 AM"
        status="waits"
        icon="circle-help"
        statusLabel="Left to you"
        density="desk"
        divider
      />,
    );
    expect(screen.getByText('Left to you')).toBeTruthy();
    expect(screen.queryByText('Put it back')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

const steps: RecipeStep[] = [
  { id: 'w', kind: 'when', title: 'When a trial ends' },
  {
    id: 'd',
    kind: 'decide',
    title: 'Are they on the free plan?',
    options: [
      { id: 'free', label: 'Free plan' },
      { id: 'paid', label: 'Paid plan' },
    ],
    chosen: 'free',
  },
  { id: 'e', kind: 'do', title: 'Email them', detail: 'Twice.' },
];

const recipe: RecipeProps = {
  steps,
  words: {
    when: 'When',
    decide: 'Decide',
    do: 'Do',
    add: 'Add a step',
    edit: 'Edit',
    remove: 'Remove',
    moveUp: 'Move up',
    moveDown: 'Move down',
    looksRight: 'Looks right',
    fromSentence: 'Here is what we understood.',
    edited: 'Edited by you',
    fixIt: 'Say it again',
    emptyTitle: 'No steps yet',
    emptyBody: 'Say what should happen.',
    editTitle: 'Edit this step',
    stepLabel: 'What happens',
    bodyLabel: 'The email',
    save: 'Save',
    close: 'Close',
  },
  onAdd: noop,
  onEdit: noop,
  onMove: noop,
  onRemove: noop,
  onChoose: noop,
};

describe('Recipe', () => {
  it('shows the steps as when, decide and do', () => {
    show(<Recipe {...recipe} />);
    for (const text of [
      'When a trial ends',
      'Are they on the free plan?',
      'Email them',
      'Twice.',
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(screen.getByText('Decide')).toBeTruthy();
  });

  it('says it is empty, and offers a sentence box', () => {
    const onSubmit = vi.fn();
    show(
      <Recipe
        {...recipe}
        steps={[]}
        sentence={{
          label: 'Say what should happen',
          value: 'Email them twice.',
          onChange: noop,
          buttonLabel: 'Make the steps',
          onSubmit,
        }}
      />,
    );
    expect(screen.getByText('No steps yet')).toBeTruthy();
    tap('Make the steps');
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it('says a sentence could not be used', () => {
    show(
      <Recipe
        {...recipe}
        steps={[]}
        sentence={{
          label: 'Say',
          value: 'x',
          onChange: noop,
          buttonLabel: 'Make the steps',
          onSubmit: noop,
          problem: "We couldn't turn that into steps.",
        }}
      />,
    );
    expect(screen.getByText("We couldn't turn that into steps.")).toBeTruthy();
  });

  it('confirms steps made from a sentence with Looks right', () => {
    const onConfirm = vi.fn();
    show(<Recipe {...recipe} fromSentence onConfirm={onConfirm} />);
    expect(screen.getByText('Here is what we understood.')).toBeTruthy();
    tap('Looks right');
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('does not confirm while a step needs a choice or cannot be understood', () => {
    const onConfirm = vi.fn();
    const bad = steps.map((s) =>
      s.id === 'e'
        ? { ...s, problem: 'unclear' as const, problemLabel: "We couldn't understand this step." }
        : s,
    );
    show(<Recipe {...recipe} steps={bad} fromSentence onConfirm={onConfirm} />);
    expect(screen.getByText("We couldn't understand this step.")).toBeTruthy();
    tap('Looks right');
    expect(onConfirm).not.toHaveBeenCalled();
    tap('Say it again');
  });

  it('edits a step with its one pencil, and chooses, the chosen option marked', () => {
    const onEdit = vi.fn();
    const onChoose = vi.fn();
    show(<Recipe {...recipe} onEdit={onEdit} onChoose={onChoose} />);
    // One pencil a step, and nothing else to tap on it.
    expect(screen.getAllByRole('button', { name: /^Edit / })).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /Move|Remove/ })).toBeNull();
    press('Edit Email them');
    tap('Paid plan');
    expect(onEdit).toHaveBeenCalledWith('e');
    expect(onChoose).toHaveBeenCalledWith('d', 'paid');
    expect(screen.getByRole('radio', { name: 'Free plan' }).getAttribute('aria-checked')).toBe(
      'true',
    );
  });

  it('moves and removes a step in its sheet, never past what starts it', () => {
    const onMove = vi.fn();
    const onRemove = vi.fn();
    show(<Recipe {...recipe} editing="d" onMove={onMove} onRemove={onRemove} />);
    // The decide step sits right under the trigger: it can't move above it.
    expect(screen.getByRole('button', { name: 'Move up' }).getAttribute('aria-disabled')).toBe(
      'true',
    );
    tap('Move down');
    tap('Remove');
    expect(onMove).toHaveBeenCalledWith('d', 1);
    expect(onRemove).toHaveBeenCalledWith('d');
    cleanup();
    show(<Recipe {...recipe} editing="w" />);
    expect(screen.queryByText('Move down')).toBeNull();
    expect(screen.queryByText('Remove')).toBeNull();
    cleanup();
    // What starts it says why it neither moves nor goes, when its words say so.
    show(<Recipe {...recipe} words={{ ...recipe.words, fixed: 'It stays first.' }} editing="w" />);
    expect(screen.getByText('It stays first.')).toBeTruthy();
  });

  it('says a removed step in a toast with Undo, and nothing without one (SEND-04)', () => {
    const onUndo = vi.fn();
    const onDismiss = vi.fn();
    show(
      <RemovedToast
        message="Removed “Tell me”"
        undo="Undo"
        onUndo={onUndo}
        onDismiss={onDismiss}
      />,
    );
    tap('Undo');
    expect(onUndo).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledOnce();
    cleanup();
    const { container } = show(<RemovedToast undo="Undo" onUndo={noop} onDismiss={noop} />);
    expect(container.textContent).toBe('');
  });

  it('shows the whole email in the sheet, and only reads once it is locked', () => {
    const withBody = steps.map((s) => (s.id === 'e' ? { ...s, body: 'Hi {first name}.' } : s));
    show(<Recipe {...recipe} steps={withBody} editing="e" onEditBody={noop} />);
    expect(screen.getByText('The email')).toBeTruthy();
    cleanup();
    // With nothing to reword (a flow's step), the sheet names the step and offers what it has.
    show(<Recipe {...recipe} steps={withBody} editing="e" editSettings={<p>Sent from</p>} />);
    expect(screen.queryByText('The email')).toBeNull();
    expect(screen.queryByText('What happens')).toBeNull();
    expect(screen.getAllByText('Email them').length).toBeGreaterThan(1);
    expect(screen.getByText('Sent from')).toBeTruthy();
    expect(screen.queryByText('Save')).toBeNull();
    cleanup();
    show(<Recipe {...recipe} locked />);
    expect(screen.queryByRole('button', { name: /^Edit / })).toBeNull();
    expect(screen.queryByText('Add a step')).toBeNull();
  });

  it('adds a step, and says when steps were edited', () => {
    const onAdd = vi.fn();
    show(<Recipe {...recipe} edited onAdd={onAdd} />);
    expect(screen.getByText('Edited by you')).toBeTruthy();
    tap('Add a step');
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it('edits a step in a sheet', () => {
    const onSave = vi.fn();
    show(<Recipe {...recipe} editing="e" onSave={onSave} onEditValue={noop} onCloseEdit={noop} />);
    expect(screen.getByText('Edit this step')).toBeTruthy();
    tap('Save');
    expect(onSave).toHaveBeenCalledOnce();
  });
});

describe('the four showcases', () => {
  it('show every state, in English and in Spanish', () => {
    const first = show(
      <>
        <GateRowShowcase />
        <DraftCardShowcase />
        <DialShowcase />
        <RecipeShowcase />
      </>,
    );
    expect(screen.getByText('Not enough balance')).toBeTruthy();
    expect(screen.getByText('Locked: a draft at most')).toBeTruthy();
    first.unmount();
    show(
      <>
        <GateRowShowcase />
        <DraftCardShowcase />
        <DialShowcase />
        <RecipeShowcase />
      </>,
      'es',
    );
    expect(screen.getByText('Saldo insuficiente')).toBeTruthy();
    expect(screen.getByText('Bloqueado: un borrador como mucho')).toBeTruthy();
  });
});
