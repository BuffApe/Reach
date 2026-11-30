import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { welcome } from '../../../../prototype/data/welcome.ts';
import { stepsOf } from '../../../../prototype/playbooks-store.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { PlaybookView, type PlaybookViewProps } from './PlaybookView.tsx';
import { restore } from './playbook-editor.ts';
import { type Size, SizeProvider } from './size.tsx';

/** A removed step is said in a toast whose Undo puts it back, in playbooks as in flows (SEND-04). */

function show(ui: ReactNode, size: Size = 'phone') {
  const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);

const view: PlaybookViewProps = {
  name: welcome.name,
  line: welcome.line,
  status: 'ready',
  steps: welcome.steps,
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

describe('a removed playbook step (SEND-04)', () => {
  it('is kept with where it was, put back by Undo, and forgotten once the toast leaves', () => {
    const open = play(seed('section-reaches'), { type: 'playbook-open', id: 'welcome' });
    const before = stepsOf(open.reaches.playbooks).map((x) => x.id);
    const last = before.at(-1) ?? '';
    const gone = play(
      open,
      { type: 'playbook-edit', step: last },
      { type: 'playbook-remove', step: last },
    );
    expect(gone.reaches.playbooks.editing).toBe('');
    expect(gone.reaches.playbooks.removed?.step.id).toBe(last);
    expect(stepsOf(gone.reaches.playbooks).map((x) => x.id)).toEqual(before.slice(0, -1));
    const back = play(gone, { type: 'playbook-undo-remove' });
    expect(stepsOf(back.reaches.playbooks).map((x) => x.id)).toEqual(before);
    expect(back.reaches.playbooks.removed).toBeNull();
    // Undo with nothing removed changes nothing; the toast leaving forgets the step.
    expect(play(back, { type: 'playbook-undo-remove' }).reaches.playbooks).toBe(
      back.reaches.playbooks,
    );
    expect(play(gone, { type: 'playbook-removed-seen' }).reaches.playbooks.removed).toBeNull();
    // What starts it never goes.
    const when = play(open, { type: 'playbook-remove', step: before[0] ?? '' });
    expect(stepsOf(when.reaches.playbooks).map((x) => x.id)).toEqual(before);
    expect(when.reaches.playbooks.removed).toBeNull();
  });

  it('is said in a toast with Undo, on a phone and in a desk pane', () => {
    const onUndo = vi.fn();
    const onDismissRemoved = vi.fn();
    show(
      <PlaybookView
        {...view}
        removed="Tell me if they reply"
        onUndo={onUndo}
        onDismissRemoved={onDismissRemoved}
      />,
    );
    expect(screen.getByText('Removed “Tell me if they reply”')).toBeTruthy();
    fireEvent.click(screen.getByText('Undo'));
    expect(onUndo).toHaveBeenCalledOnce();
    expect(onDismissRemoved).toHaveBeenCalledOnce();
    cleanup();
    show(
      <PlaybookView
        {...view}
        removed="Tell me if they reply"
        list={{ running: [], ready: [], later: [], onOpen: noop, onSentence: noop }}
      />,
      'desktop',
    );
    expect(screen.getByText('Removed “Tell me if they reply”')).toBeTruthy();
  });

  it('goes back where it was', () => {
    const [a, b, c] = welcome.steps;
    if (!a || !b || !c) throw new Error('the welcome series has three steps');
    expect(restore([a, c], b, 1)).toEqual([a, b, c]);
  });
});
