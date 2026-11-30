import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { seed } from '../../../../prototype/seeds.ts';
import { type Action, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { FirstEmailView, type FirstEmailViewProps } from './FirstEmailView.tsx';
import { QuestionsView, type QuestionsViewProps } from './QuestionsView.tsx';
import { SizeProvider } from './size.tsx';
import { UnderstoodView, type UnderstoodViewProps } from './UnderstoodView.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};

const email: FirstEmailViewProps = {
  subject: 'Welcome to Lumen Notes',
  draft: 'Hi.',
  to: 'maya@example.com',
  cost: 'Free',
  status: 'sent',
  sentAt: 'Nov 14, 2026, 9:02 AM',
  onSend: noop,
  onChange: noop,
  onDone: noop,
};

describe('FirstEmailView (C-107)', () => {
  it('says Sent and On its way, naming her address, until a provider reports delivery', () => {
    show(<FirstEmailView {...email} />);
    // The heading says it; no chip repeats it above (START-03).
    expect(screen.queryByText('Sent')).toBeNull();
    expect(screen.getByText('On its way')).toBeTruthy();
    expect(
      screen.getByText("It's on its way to maya@example.com. This is what your people will see."),
    ).toBeTruthy();
    expect(screen.queryByText('Delivered')).toBeNull();
    expect(screen.queryByText('It arrived')).toBeNull();
    expect(screen.queryByText("It's in your inbox. This is what your people will see.")).toBeNull();
  });

  it('says Delivered and It arrived only when delivered', () => {
    show(<FirstEmailView {...email} status="delivered" />);
    expect(screen.getByText('It arrived')).toBeTruthy();
    expect(screen.queryByText('On its way')).toBeNull();
  });

  it('says it in Spanish', () => {
    show(<FirstEmailView {...email} />, 'es');
    expect(screen.getByText('Va en camino')).toBeTruthy();
  });
});

const questions: QuestionsViewProps = {
  name: '',
  what: 'A notes app.',
  who: 'People.',
  voice: '',
  onName: noop,
  onWhat: noop,
  onWho: noop,
  onVoice: noop,
  onDone: noop,
};

describe('QuestionsView (C-108)', () => {
  it('asks what it is called first, and waits for it', () => {
    const onDone = vi.fn();
    show(<QuestionsView {...questions} onDone={onDone} />);
    expect(screen.getByText('A few quick questions')).toBeTruthy();
    expect(screen.getByLabelText("What's it called?")).toBeTruthy();
    fireEvent.click(screen.getByText('Continue'));
    expect(onDone).not.toHaveBeenCalled();
  });

  it('goes on once it has a name', () => {
    const onDone = vi.fn();
    show(<QuestionsView {...questions} name="Lumen Notes" onDone={onDone} />);
    fireEvent.click(screen.getByText('Continue'));
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('says a few questions instead for a site that can not be read', () => {
    show(<QuestionsView {...questions} name="Lumen Notes" unreadable />);
    expect(screen.getByText(/Answer a few questions instead/)).toBeTruthy();
  });
});

const understood: UnderstoodViewProps = {
  name: 'Lumen Notes',
  line: 'Notes.',
  tone: 'Plain',
  questions: [],
  source: 'questions',
  readCost: '$0.01',
  onName: noop,
  onLine: noop,
  onTone: noop,
  onConfirm: noop,
};

describe('UnderstoodView (C-108)', () => {
  it('shows the name she typed, and goes on', () => {
    const onConfirm = vi.fn();
    show(<UnderstoodView {...understood} onConfirm={onConfirm} />);
    expect(screen.getByDisplayValue('Lumen Notes')).toBeTruthy();
    fireEvent.click(screen.getByText('Looks right'));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('leaves the name empty with its label, and waits until it is filled', () => {
    const onConfirm = vi.fn();
    show(<UnderstoodView {...understood} name="" onConfirm={onConfirm} />);
    expect(screen.getByLabelText('Name')).toBeTruthy();
    fireEvent.click(screen.getByText('Looks right'));
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe('the first five minutes in the prototype', () => {
  const play = (page: ReturnType<typeof seed>, ...actions: Action[]) =>
    actions.reduce(reduce, page);

  it('lands on Sent after sending, and delivered is a state to play', () => {
    const sent = play(seed('site-read'), { type: 'confirm-profile' }, { type: 'send-first-email' });
    expect(sent.firstEmail.status).toBe('sent');
    expect(seed('first-email-delivered').firstEmail.status).toBe('delivered');
    // Both count as gone: Home's next step moves on.
    expect(play(seed('first-email-delivered'), { type: 'next' }).screen).toBe('import');
  });

  it('uses the name she typed, never a stand-in, and has no profile name until she types one', () => {
    const typed = play(
      seed('empty'),
      { type: 'no-website' },
      { type: 'answer', field: 'name', value: 'Acme Notes' },
      { type: 'answer', field: 'what', value: 'A notes app.' },
      { type: 'finish-questions' },
    );
    expect(typed.profile?.businessName).toBe('Acme Notes');
    const unnamed = play(
      seed('empty'),
      { type: 'no-website' },
      { type: 'answer', field: 'what', value: 'A notes app.' },
      { type: 'finish-questions' },
    );
    expect(unnamed.profile?.businessName).toBe('');
  });
});
