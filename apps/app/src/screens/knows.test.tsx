import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { itemsOf, usedLast } from '../../../../prototype/knows-store.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { type Action, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { KnowsFactView, type KnowsFactViewProps } from './KnowsFactView.tsx';
import { KnowsItemView, type KnowsItemViewProps } from './KnowsItemView.tsx';
import { KnowsView, type KnowsViewProps } from './KnowsView.tsx';
import { MoreView } from './MoreView.tsx';
import { ShellKnowsFactView, ShellKnowsItemView, ShellKnowsView } from './shell-knows-views.tsx';
import { SizeProvider } from './size.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const tap = (words: string) => fireEvent.click(screen.getByText(words));
const site = 'From lumennotes.example, Nov 14, 2026';

const price = {
  id: 'price',
  label: 'Pricing',
  text: 'Free for one.',
  source: site,
  from: 'website',
} as const;
const tone = {
  id: 'tone',
  label: 'How you sound',
  text: 'Friendly and plain',
  source: site,
  from: 'website',
} as const;

const list: KnowsViewProps = {
  rows: [price, tone],
  used: [price],
  usedFor: 'Priya Nair',
  onBack: noop,
  onOpen: noop,
  onAddFact: noop,
  onAddDocument: noop,
};

const item: KnowsItemViewProps = {
  label: 'Pricing',
  text: 'Free for one.',
  source: site,
  from: 'website',
  onBack: noop,
  onEdit: noop,
  onDraft: noop,
  onSave: noop,
  onCancel: noop,
  onErase: noop,
};

const fact: KnowsFactViewProps = { fact: '', onBack: noop, onFact: noop, onSave: noop };

describe('KnowsView', () => {
  it('lists what Reach knows, opens one, and shows what the last draft used with its source', () => {
    const onOpen = vi.fn();
    show(<KnowsView {...list} onOpen={onOpen} />);
    expect(screen.getByText('What it used last')).toBeTruthy();
    expect(screen.getByText('In the draft it wrote for Priya Nair.')).toBeTruthy();
    expect(screen.getByText(site)).toBeTruthy();
    tap('How you sound');
    expect(onOpen).toHaveBeenCalledWith('tone');
  });

  it('heads a card for each source: her website, then what she added', () => {
    const said = {
      ...tone,
      id: 'said',
      label: 'Something you told Reach',
      from: 'sentence',
    } as const;
    show(<KnowsView {...list} rows={[price, said]} used={[]} />);
    expect(screen.getByText('From your website')).toBeTruthy();
    expect(screen.getByText('You added')).toBeTruthy();
    // Each row is its name over its words, never a settings row with a glyph.
    expect(screen.getByRole('button', { name: 'Pricing. Free for one.' })).toBeTruthy();
    tap('Something you told Reach');
  });

  it('says approved answers are not here yet, and why, without a button for them', () => {
    show(<KnowsView {...list} />);
    expect(screen.getByText('Answers you approved')).toBeTruthy();
    expect(screen.getByText(/None yet\. When you approve a reply/)).toBeTruthy();
  });

  it('adds a fact (the one primary) or a document', () => {
    const onAddFact = vi.fn();
    const onAddDocument = vi.fn();
    show(<KnowsView {...list} onAddFact={onAddFact} onAddDocument={onAddDocument} />);
    tap('Add a fact in a sentence');
    tap('Add a document');
    expect(onAddFact).toHaveBeenCalledOnce();
    expect(onAddDocument).toHaveBeenCalledOnce();
  });

  it('leaves out "Add a document" when it is not given, and the fact is the one action', () => {
    show(<KnowsView {...list} onAddDocument={undefined} />);
    expect(screen.queryByText('Add a document')).toBeNull();
    expect(screen.getByText('Add a fact in a sentence')).toBeTruthy();
  });

  it('says plainly when there is nothing yet, and leaves out what it used last', () => {
    show(<KnowsView {...list} rows={[]} used={[]} />);
    expect(
      screen.getByText(
        "Reach hasn't learned anything about your business yet. Add a fact, or a document.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText('From your website')).toBeNull();
    expect(screen.queryByText('What it used last')).toBeNull();
  });

  it('offers Undo for an erased item, and no question first', () => {
    const onUndo = vi.fn();
    show(<KnowsView {...list} erased={{ id: 'price', label: 'Pricing' }} onUndo={onUndo} />);
    expect(screen.getByText('Pricing is gone for good.')).toBeTruthy();
    expect(screen.queryByText(/are you sure/i)).toBeNull();
    tap('Undo');
    expect(onUndo).toHaveBeenCalledOnce();
  });

  it('says it in Spanish', () => {
    show(<KnowsView {...list} />, 'es');
    expect(screen.getByText('Agregar un documento')).toBeTruthy();
  });
});

describe('KnowsItemView', () => {
  it('shows its words and where it came from, and changes or erases', () => {
    const onEdit = vi.fn();
    const onErase = vi.fn();
    show(<KnowsItemView {...item} used onEdit={onEdit} onErase={onErase} />);
    expect(screen.getByText('Free for one.')).toBeTruthy();
    expect(screen.getByText(site)).toBeTruthy();
    expect(screen.getByText('Used in your last draft')).toBeTruthy();
    tap('Change it');
    tap('Erase');
    expect(onEdit).toHaveBeenCalledOnce();
    expect(onErase).toHaveBeenCalledOnce();
  });

  it('edits in a field of four rows, so her words are never cut', () => {
    show(
      <KnowsItemView {...item} draft="Free for one person. Teams are $4 a person each month." />,
    );
    const field = screen.getByLabelText('What Reach should know');
    expect(field.tagName).toBe('TEXTAREA');
    expect(field.getAttribute('rows')).toBe('4');
  });

  it('edits: save, or cancel, and no save for empty words', () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    const first = show(
      <KnowsItemView {...item} draft="Free for two." onSave={onSave} onCancel={onCancel} />,
    );
    tap('Save');
    tap('Cancel');
    expect(onSave).toHaveBeenCalledOnce();
    expect(onCancel).toHaveBeenCalledOnce();
    first.unmount();
    show(<KnowsItemView {...item} draft="  " onSave={onSave} />);
    fireEvent.click(screen.getByText('Save'));
    expect(onSave).toHaveBeenCalledOnce();
  });
});

describe('KnowsFactView', () => {
  it('takes the sentence in a field of three rows', () => {
    show(<KnowsFactView {...fact} />);
    const field = screen.getByLabelText('Your sentence');
    expect(field.tagName).toBe('TEXTAREA');
    expect(field.getAttribute('rows')).toBe('3');
  });

  it('adds a fact only once it has words', () => {
    const onSave = vi.fn();
    const first = show(<KnowsFactView {...fact} onSave={onSave} />);
    fireEvent.click(screen.getByText('Add it'));
    expect(onSave).not.toHaveBeenCalled();
    first.unmount();
    show(<KnowsFactView {...fact} fact="Closed on holidays." onSave={onSave} />);
    tap('Add it');
    expect(onSave).toHaveBeenCalledOnce();
  });
});

describe('What Reach knows inside the shell, and in More', () => {
  it('shows the list, one thing and the fact form with the tab bar around them', () => {
    const first = show(<ShellKnowsView {...list} balance="$1.99" onSelect={noop} />);
    expect(screen.getAllByText('Pricing').length).toBe(2);
    first.unmount();
    const second = show(<ShellKnowsItemView {...item} balance="$1.99" onSelect={noop} />);
    expect(screen.getByText('Where it came from')).toBeTruthy();
    second.unmount();
    show(<ShellKnowsFactView {...fact} balance="$1.99" onSelect={noop} />);
    expect(screen.getByText('Your sentence')).toBeTruthy();
  });

  it('opens from More', () => {
    const onKnows = vi.fn();
    show(
      <MoreView
        balance="$1.99"
        address="none"
        business="Lumen Notes"
        onBalance={noop}
        onKnows={onKnows}
        onSettings={noop}
      />,
    );
    tap('What Reach knows');
    expect(onKnows).toHaveBeenCalledOnce();
  });

  it('never says brain, memory, embedding or knowledge base', () => {
    const words = Object.entries(en)
      .filter(([key]) => key.startsWith('app.knows.') || key.startsWith('app.more.knows'))
      .map(([, value]) => value)
      .join(' ');
    expect(words).not.toMatch(/brain|memory|embedding|knowledge base|are you sure/i);
  });
});

describe('what Reach knows in the prototype', () => {
  const start = seed('knows-list');
  const play = (page: ReturnType<typeof seed>, ...actions: Action[]) =>
    actions.reduce(reduce, page);

  it('is seeded from what her website read gave: name, line, tone and the three questions', () => {
    const items = itemsOf(start.knows, start.profile);
    expect(items.map((x) => x.id)).toEqual(['about', 'tone', 'q1', 'q2', 'q3', 'price', 'refunds']);
    expect(items[0]?.title).toBe('Lumen Notes');
    expect(usedLast(items).map((x) => x.id)).toEqual(['price', 'tone']);
  });

  it('has only two items when her site could not be read', () => {
    const answers = { ...start.profile, source: 'questions' } as NonNullable<typeof start.profile>;
    expect(itemsOf(start.knows, answers).map((x) => x.id)).toEqual(['about', 'tone']);
    expect(itemsOf(start.knows, null)).toEqual([]);
  });

  it('opens one, changes its words, and cancels or saves', () => {
    const open = play(start, { type: 'knows-open', id: 'price' });
    expect(open.screen).toBe('knows-item');
    const editing = play(open, { type: 'knows-edit' }, { type: 'knows-draft', text: 'Free.' });
    expect(editing.knows.draft).toBe('Free.');
    expect(play(editing, { type: 'knows-cancel' }).knows.draft).toBeNull();
    const saved = play(editing, { type: 'knows-save' });
    expect(itemsOf(saved.knows, saved.profile).find((x) => x.id === 'price')?.text).toBe('Free.');
    expect(
      play(editing, { type: 'knows-draft', text: ' ' }, { type: 'knows-save' }).knows.draft,
    ).toBe(' ');
  });

  it('erases for good with Undo for a few seconds, and Undo brings it back', () => {
    const erased = seed('knows-erased');
    expect(erased.screen).toBe('knows');
    expect(erased.knows.undo).toBe('price');
    expect(itemsOf(erased.knows, erased.profile).some((x) => x.id === 'price')).toBe(false);
    const back = play(erased, { type: 'knows-undo' });
    expect(back.screen).toBe('knows-item');
    expect(itemsOf(back.knows, back.profile).some((x) => x.id === 'price')).toBe(true);
    expect(play(erased, { type: 'knows-dismiss' }).knows.undo).toBeNull();
  });

  it('adds a fact in a sentence, and a document', () => {
    const typing = play(
      start,
      { type: 'knows-fact-open' },
      { type: 'knows-fact', text: 'Closed on holidays.' },
    );
    expect(typing.screen).toBe('knows-fact');
    const added = play(typing, { type: 'knows-fact-save' });
    expect(added.screen).toBe('knows-item');
    expect(itemsOf(added.knows, added.profile).at(-1)?.source).toBe('sentence');
    const empty = play(start, { type: 'knows-fact-open' }, { type: 'knows-fact-save' });
    expect(empty.screen).toBe('knows-fact');
    const doc = play(start, { type: 'knows-document' });
    expect(itemsOf(doc.knows, doc.profile).at(-1)?.source).toBe('document');
    expect(play(doc, { type: 'knows-erase' }).knows.gone).toEqual([]);
  });

  it('opens nothing when nothing is open, and starts empty before the website is read', () => {
    expect(seed('knows-empty').profile).toBeNull();
    const nothing = play(
      start,
      { type: 'knows-edit' },
      { type: 'knows-erase' },
      { type: 'knows-draft', text: 'x' },
    );
    expect(nothing.knows.draft).toBeNull();
    expect(nothing.knows.gone).toEqual([]);
    expect(seed('knows-item').screen).toBe('knows-item');
    expect(seed('knows-editing').knows.draft).toBe(itemsOf(start.knows, start.profile)[5]?.text);
    expect(seed('knows-fact').screen).toBe('knows-fact');
  });
});
