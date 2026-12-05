// Milestone 2's import scenes (C-008, C-009, C-010): a spreadsheet, Stripe, and the product's events.
// Every count is the list's own (`data/reviews.ts`).
import { whenShort } from '../apps/app/src/screens/inbox-words.ts';
import { NOW } from './data/ledger.ts';
import { workspace } from './data/maya.ts';
import { events as sample } from './data/people.ts';
import { csvReview, oldListReview, stripeReview } from './data/reviews.ts';
import { one, type Scene, tap, withStates } from './scene-kit.ts';

const col = (header: string, sample: string, fieldLabel: string, field: string) => ({
  header,
  sample,
  fieldLabel,
  matched: field !== 'none',
  field,
});

const columns = [
  col('E-mail', 'priya.nair@example.com', 'Email', 'email'),
  col('Full name', 'Priya Nair', 'Name', 'name'),
  col('Mobile no.', '+1 415 555 0114', 'Phone', 'phone'),
  col('Joined', '2026-10-03', 'Not used', 'none'),
  col('Newsletter', 'yes', 'Agreed to email', 'consent'),
];
const oddColumns = [
  col('Contact', 'Priya Nair <priya.nair@example.com>', 'Not used', 'none'),
  col('Who', 'Beta', 'Not used', 'none'),
  col('When', '2026-10-03', 'Not used', 'none'),
];
const fields = ['Email', 'Name', 'Phone', 'Signed up on', 'Agreed to email', 'Not used'].map(
  (label, i) => ({
    id: ['email', 'name', 'phone', 'signedUp', 'consent', 'none'][i] ?? 'none',
    label,
  }),
);
const file = { fields, onPick: tap, onEdit: tap, onCloseEdit: tap, onMatch: tap, onReview: tap };

const n = (x: number) => x.toLocaleString('en-US');
const review = {
  source: 'spreadsheet',
  rows: n(csvReview.rows),
  people: n(csvReview.people),
  merged: n(csvReview.merged),
  unusable: csvReview.unusable.map((u) => ({ row: `Row ${u.row}`, reason: 'No email address' })),
  unusableCount: n(csvReview.unusable.length),
  tag: 'beta user',
  said: n(csvReview.said),
  blank: n(csvReview.blank),
  where: 'Our beta sign-up page',
  onAnswer: tap,
  onWhere: tap,
  onImport: tap,
  onPeople: tap,
  onMore: tap,
};

/** The latest events, newest first, as the list has them: all after her workspace began. */
const when = (at: string) => whenShort('en-US', at, Date.parse(NOW), workspace.timeZone);
/** What each event said about email, in the row's words (START-18). */
const said: Record<string, string> = {
  'email: agreed': 'agreed',
  'email: unknown': "hasn't answered",
  'email: stopped': 'asked us to stop',
};
const made = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: workspace.timeZone,
}).format(Date.parse(sample.madeAt));
const events = {
  hasSource: true,
  source: sample.source,
  keyText: `Ends ${sample.hint} · made ${made}`,
  ingest: sample.ingest,
  events: sample.received.map((e, i) => ({
    id: `e${i + 1}`,
    name: e.name.replaceAll('_', ' '),
    detail: e.consent ? `${e.who} · ${said[e.consent]}` : e.who,
    face: { name: e.who },
    time: when(e.at),
    test: false,
  })),
  onCreate: tap,
  onNewKey: tap,
  onCopy: tap,
  onTest: tap,
  onPeople: tap,
};

/** The test she sent: about nobody, in the same words as the rest. */
const testRow = {
  id: 't1',
  name: sample.test.name.replaceAll('_', ' '),
  detail: `A test · ${said[sample.test.consent]}`,
  time: when(sample.test.at),
  test: true,
};

export const importScenes: Scene[] = [
  ...withStates('import-source', 'Bring in people', 'ImportSourceView', { onSource: tap }),
  ...withStates('spreadsheet-import', 'A spreadsheet · match columns', 'ImportFileView', {
    ...file,
    file: 'beta-users.csv',
    // The same file the review counts: one number on both screens.
    rows: `${n(csvReview.rows)} rows`,
    columns,
  }),
  one('import-file-pick', 'A spreadsheet · choose a file', 'ImportFileView', {
    ...file,
    columns: [],
  }),
  one('import-file-odd', 'A spreadsheet · odd columns', 'ImportFileView', {
    ...file,
    file: 'old-list.xlsx',
    rows: `${n(oldListReview.rows)} rows`,
    emailMissing: true,
    columns: oddColumns,
  }),
  // The ones who left it blank start as haven't answered; saying yes for them is her deliberate choice.
  ...withStates('import-review', 'Before we bring them in', 'ImportReviewView', {
    ...review,
    answer: 'unsure',
  }),
  one(
    'import-review-unanswered',
    `Before we bring them in · she says the ${csvReview.blank} agreed`,
    'ImportReviewView',
    { ...review, answer: 'yes' },
  ),
  one(
    'import-review-everyone',
    'Before we bring them in · a file with no consent column',
    'ImportReviewView',
    { ...review, said: undefined, blank: n(csvReview.people), answer: 'unsure' },
  ),
  one('import-done', 'People are in', 'ImportReviewView', {
    ...review,
    done: true,
    agreedAfter: n(csvReview.said),
    waitingAfter: n(csvReview.blank),
  }),
  // Stripe customers are named, never rows; most are already in her list, and keep their answers.
  one('import-review-stripe', 'Stripe · before we bring them in', 'ImportReviewView', {
    ...review,
    source: 'stripe',
    tag: 'paying',
    rows: n(stripeReview.rows),
    people: n(stripeReview.people),
    merged: n(stripeReview.merged),
    unusable: stripeReview.unusable.map((u) => ({ row: u.name, reason: 'No email address' })),
    unusableCount: n(stripeReview.unusable.length),
    said: undefined,
    blank: n(stripeReview.blank),
    answer: 'unsure',
    where: 'Stripe',
  }),
  ...withStates('product-events-in', 'Your product’s events', 'EventsView', events),
  one('events-empty', 'Your product’s events · no key yet', 'EventsView', {
    ...events,
    hasSource: false,
    events: [],
  }),
  // Right after she made it: the whole key, once, to copy (made up).
  one('events-key', 'Your product’s events · waiting', 'EventsView', {
    ...events,
    newKey: sample.madeKey,
    events: [],
  }),
  one('events-test', 'Your product’s events · test sent', 'EventsView', {
    ...events,
    events: [testRow, ...events.events],
  }),
];
