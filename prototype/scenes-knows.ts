// What Reach knows (C-030): the list with what it learned from lumennotes.example, nothing yet, one
// thing, changing it, one just erased (with Undo), adding a fact, and the list and one thing at a
// tablet and a computer. Sample rows are what C-002 read, in English.
import { PRICING } from './data/knows.ts';
import { one, type Scene, shell, tap, withStates } from './scene-kit.ts';

const site = 'From lumennotes.example, Nov 14, 2026';

const row = (id: string, label: string, text: string, source = site, from = 'website') => ({
  id,
  label,
  text,
  source,
  from,
});

const about = row(
  'about',
  'Lumen Notes',
  'Notes that sort themselves, so you find things by asking.',
);
const tone = row('tone', 'How you sound', 'Friendly and plain');
const offline = row(
  'q1',
  'Does it work offline?',
  "Yes. Your notes are kept on your device, and they sync when you're back online.",
);
const exportQ = row(
  'q2',
  'Can I export my notes?',
  'Yes. Export everything as text files, any time, from Settings.',
);
const cost = row('q3', 'How much does it cost?', PRICING);
const price = row('price', 'Pricing', PRICING);
const refunds = row(
  'refunds',
  'Refunds',
  'Cancel any time. We refund your last month, no questions asked.',
);
const plans = row(
  'doc-plans',
  'Pricing and plans',
  'A 3-page PDF. Reach uses it when it answers questions about plans.',
  'From pricing-and-plans.pdf, Nov 17, 2026',
  'document',
);

const rows = [about, tone, offline, exportQ, cost, price, refunds];

const list = {
  ...shell,
  rows,
  used: [price, tone],
  usedFor: 'Priya Nair',
  onOpen: tap,
  onAddFact: tap,
  onAddDocument: tap,
  onUndo: tap,
  onDismiss: tap,
};

const item = {
  ...shell,
  label: 'Pricing',
  text: PRICING,
  source: site,
  from: 'website',
  used: true,
  onEdit: tap,
  onDraft: tap,
  onSave: tap,
  onCancel: tap,
  onErase: tap,
};

const framed = (
  f: 'tablet' | 'desktop',
  key: string,
  title: string,
  view: 'ShellKnowsView' | 'ShellKnowsItemView',
  props: Record<string, unknown>,
): Scene => ({ ...one(key, title, view, props), frame: f }) as Scene;

export const knowsScenes: Scene[] = [
  ...withStates('what-the-ai-knows-screens', 'What Reach knows', 'ShellKnowsView', list),
  one('what-the-ai-knows-empty', 'What Reach knows · nothing yet', 'ShellKnowsView', {
    ...list,
    rows: [],
    used: [],
  }),
  one('what-the-ai-knows-document', 'What Reach knows · a document added', 'ShellKnowsView', {
    ...list,
    rows: [...rows, plans],
  }),
  one('what-the-ai-knows-item', 'One thing Reach knows', 'ShellKnowsItemView', item),
  one('what-the-ai-knows-editing', 'One thing Reach knows · changing it', 'ShellKnowsItemView', {
    ...item,
    draft: item.text,
  }),
  one('what-the-ai-knows-erased', 'What Reach knows · erased, with Undo', 'ShellKnowsView', {
    ...list,
    rows: rows.filter((r) => r.id !== 'price'),
    used: [tone],
    erased: { id: 'price', label: 'Pricing' },
  }),
  one('what-the-ai-knows-fact', 'Add a fact in a sentence', 'ShellKnowsFactView', {
    ...shell,
    fact: '',
    onFact: tap,
    onSave: tap,
  }),
  one('what-the-ai-knows-fact-typed', 'Add a fact · typed', 'ShellKnowsFactView', {
    ...shell,
    fact: 'We are closed on public holidays.',
    onFact: tap,
    onSave: tap,
  }),
  ...(['tablet', 'desktop'] as const).flatMap((f) => [
    framed(f, `${f}-what-the-ai-knows`, `What Reach knows · ${f}`, 'ShellKnowsView', list),
    framed(
      f,
      `${f}-what-the-ai-knows-item`,
      `One thing Reach knows · ${f}`,
      'ShellKnowsItemView',
      item,
    ),
  ]),
];

export const knowsFlows = [
  {
    key: 'what-reach-knows',
    title: 'What Reach knows',
    steps: [
      { scene: 'more-menu', caption: 'More has a row for what Reach knows.' },
      {
        scene: 'what-the-ai-knows-screens',
        caption: 'What it read on her site, and what it used last.',
      },
      { scene: 'what-the-ai-knows-item', caption: 'One thing, and where it came from.' },
      { scene: 'what-the-ai-knows-editing', caption: 'She changes it in her own words.' },
      { scene: 'what-the-ai-knows-erased', caption: 'Erasing says gone for good, with Undo.' },
      { scene: 'what-the-ai-knows-fact', caption: 'A fact, in a sentence.' },
      { scene: 'what-the-ai-knows-document', caption: 'A document, added to the list.' },
      {
        scene: 'what-the-ai-knows-empty',
        caption: 'With nothing yet, it says so and how to start.',
      },
    ],
  },
];
