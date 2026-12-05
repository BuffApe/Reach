// Journey 2, "Maya tells her beta users something" (C-013 to C-015): the entry with what drafting
// costs, the AI's draft with who gets it, the card with the real email, its checks and the money,
// scheduling with Undo and Edit, and the states after (undone, sending, the provider down, held for
// balance, sent). The results are in scenes-results.ts. Sample text, in English.
import { minimumCents } from './data/balance.ts';
import {
  AFTER_DRAFT,
  AFTER_SEND,
  BALANCE,
  DRAFT_CENTS,
  HELD_CARD,
  SEND_CENTS,
  SHORT_CARD,
  UPDATE,
  UPDATE_TAKEN,
  updateSend,
  usd,
} from './data/facts.ts';
import { WAITING_UPDATE } from './data/resume.ts';
import { zones } from './data/update.ts';
import { one, type Scene, shell, tap, withStates } from './scene-kit.ts';
import {
  audience,
  body,
  card,
  clear,
  facts,
  postalBlocked,
  shortOf,
  subject,
  tooManyCard,
} from './scenes-card-parts.ts';
import { reachesProps } from './scenes-playbooks-parts.ts';

const intent = 'Tell my beta users the CSV export is live.';
/** Her first update: nothing went before it, as the sends list has it. */
const recent = (status: string, help: string) => ({
  id: 'current',
  subject,
  status,
  help,
});
export const entry = {
  ...shell,
  intent,
  note: '',
  onNote: tap,
  draftCost: usd(DRAFT_CENTS),
  balance: usd(BALANCE),
  onPaused: tap,
  onIntent: tap,
  onDraft: tap,
  onOpen: tap,
};
/**
 * What runs on its own, under the box, once she has drafted: `send-entry` stays the first look,
 * and `playbook-frame-reaches` (J4) shows the same rows with nothing drafted yet.
 */
const running = {
  flows: reachesProps.flows,
  templates: reachesProps.templates,
  playbooks: reachesProps.playbooks,
};

const lines = [
  'hello@lumennotes.example',
  'billing@lumennotes.example',
  'support@lumennotes.example',
];
export const draft = {
  ...shell,
  who: `${UPDATE.agreed} beta users · product updates`,
  how: 'hello@lumennotes.example',
  when: 'Tomorrow, 10:00 AM their time',
  zones: `${zones.file} from your file, ${zones.area} from phone area codes, ${zones.business} use your time zone.`,
  span: 'It goes out person by person at 10 AM their time: it starts at 5:00 AM your time and ends at 1:00 PM.',
  lines: lines.map((id) => ({ id, label: id })),
  line: lines[0],
  fromNote: false,
  subject,
  body,
  signature: 'Maya · Lumen Notes',
  whenValue: 'later',
  whenOptions: [
    { id: 'later', label: 'Tomorrow, 10:00 AM their time' },
    { id: 'now', label: 'Right now' },
  ],
  onSubject: tap,
  onBody: tap,
  onWhen: tap,
  onLine: tap,
  onWho: tap,
  onReview: tap,
};

const after = (delivery: string, extra: Record<string, unknown> = {}) => ({
  ...card,
  delivery,
  ...extra,
});
/** Once it went: what her history took for it, and the balance after that line. */
const spent = { ...facts, cost: usd(UPDATE_TAKEN), balance: usd(AFTER_SEND) };
const shortFacts = shortOf(SHORT_CARD);
const heldFacts = shortOf(HELD_CARD);
const ready = HELD_CARD + minimumCents;

const framed = (
  f: 'tablet' | 'desktop',
  key: string,
  title: string,
  view: 'ShellUpdateCardView' | 'ShellUpdateResultsView',
  props: Record<string, unknown>,
): Scene => ({ ...one(key, title, view, props), frame: f }) as Scene;

export const sendScenes: Scene[] = [
  // Her first update: no earlier one went (the sends list has none), so the list starts empty.
  ...withStates('send-entry', 'What to tell people', 'ShellSendView', {
    ...entry,
    intent: '',
    recent: [],
  }),
  one('send-entry-typed', 'What to tell people · typed, with a release note', 'ShellSendView', {
    ...entry,
    ...running,
    note: 'CSV export is live. Export every note as one file from Settings, to back it up or move it.',
    recent: [],
  }),
  // After the draft was written: the balance is what is left after it.
  one('send-entry-recent', 'What to tell people · her update, scheduled', 'ShellSendView', {
    ...entry,
    ...running,
    intent: '',
    balance: usd(AFTER_DRAFT),
    recent: [recent('scheduled', `${UPDATE.agreed} people · tomorrow at 10:00 AM`)],
  }),
  one('send-entry-paused', 'What to tell people · sending is paused', 'ShellSendView', {
    ...entry,
    paused: true,
    balance: usd(AFTER_SEND),
    recent: [recent('sent', `${updateSend.to.length} people`)],
  }),
  // Reach's team paused it (C-130): she can still draft; only they resume it.
  one(
    'send-entry-paused-by-reach',
    'What to tell people · Reach’s team paused sending',
    'ShellSendView',
    {
      ...entry,
      paused: true,
      pausedBy: 'reach',
      balance: usd(AFTER_SEND),
      recent: [recent('sent', `${updateSend.to.length} people`)],
    },
  ),
  ...withStates(
    'update-draft-and-audience',
    "The update · the AI's draft",
    'ShellUpdateView',
    draft,
  ),
  one('update-draft-note', 'The update · written from a release note', 'ShellUpdateView', {
    ...draft,
    fromNote: true,
  }),
  one('update-draft-now', 'The update · send now', 'ShellUpdateView', {
    ...draft,
    when: 'Right now',
    whenValue: 'now',
    span: 'It goes out right now. Where it is night (9:00 PM to 8:00 AM their time), people get it at 8:00 AM.',
  }),
  ...withStates(
    'update-card-cost-and-checks',
    'The update · the card',
    'ShellUpdateCardView',
    card,
  ),
  one('update-card-blocked', 'The update · a check blocks it', 'ShellUpdateCardView', {
    ...card,
    email: { ...card.email, address: '' },
    checks: [...clear.slice(0, 5), postalBlocked],
  }),
  one(
    'update-card-too-many',
    'The update · too many have not agreed',
    'ShellUpdateCardView',
    tooManyCard,
  ),
  one('update-card-short', 'The update · not enough balance', 'ShellUpdateCardView', {
    ...card,
    notEnough: true,
    balance: usd(SHORT_CARD),
    facts: shortFacts,
  }),
  // Sam, a Teammate on Maya's (C-125, C-126): the same check says who adds money, with no button.
  one(
    'update-card-short-teammate',
    'The update · not enough balance, as a Teammate',
    'ShellUpdateCardView',
    {
      ...card,
      notEnough: true,
      balance: usd(SHORT_CARD),
      facts: shortFacts,
      onTopUp: undefined,
      topUpBy: 'Maya',
    },
  ),
  one('update-card-paused', 'The update · sending is paused', 'ShellUpdateCardView', {
    ...card,
    paused: true,
  }),
  // Thursday's update, the one that waits on Home, Results and the console, at the balance the Send
  // tab shows (CONSOLE-04).
  one(
    'update-card-paused-by-reach',
    'The update · Reach’s team paused sending',
    'ShellUpdateCardView',
    {
      ...card,
      subject: WAITING_UPDATE.subject,
      draft: WAITING_UPDATE.body,
      people: audience(WAITING_UPDATE.people),
      time: 'Thursday, 10:00 AM their time',
      cost: usd(WAITING_UPDATE.atMostCents),
      balance: usd(AFTER_SEND),
      facts: { ...card.facts, balance: usd(AFTER_SEND), cost: usd(WAITING_UPDATE.atMostCents) },
      paused: true,
      pausedBy: 'reach',
    },
  ),
  one(
    'schedule-send-and-undo',
    'The update · scheduled, with Undo and Edit',
    'ShellUpdateCardView',
    after('scheduled'),
  ),
  one(
    'update-card-now',
    'The update · going out now',
    'ShellUpdateCardView',
    after('scheduled', { now: true, time: 'Right now' }),
  ),
  one('update-card-undone', 'The update · undone', 'ShellUpdateCardView', after('undone')),
  one(
    'update-card-sending',
    'The update · sending',
    'ShellUpdateCardView',
    // How far it has got, with Undo kept for anyone it hasn't reached (SEND-11).
    after('sending', { now: true, time: 'Right now', facts: { ...facts, reached: '142' } }),
  ),
  one(
    'update-card-down',
    'The update · the provider is down',
    'ShellUpdateCardView',
    after('retrying'),
  ),
  one(
    'update-card-held',
    'The update · held for balance',
    'ShellUpdateCardView',
    // Held whole: after she adds money it says it is ready, and waits for her to send it.
    after('held', {
      notEnough: true,
      balance: usd(HELD_CARD),
      time: 'After you add money and send it',
      facts: heldFacts,
    }),
  ),
  one(
    'update-card-held-ready',
    'The update · held, balance added',
    'ShellUpdateCardView',
    // After the top-up, less the most it costs; it goes when she sends it.
    after('held', {
      balance: usd(ready),
      time: 'When you send it',
      facts: {
        ...facts,
        balance: usd(ready),
        left: usd(ready - SEND_CENTS),
      },
    }),
  ),
  one(
    'update-card-sent',
    'The update · sent',
    'ShellUpdateCardView',
    after('sent', {
      time: facts.sentAt,
      cost: spent.cost,
      balance: usd(AFTER_SEND),
      facts: spent,
    }),
  ),
  ...(['tablet', 'desktop'] as const).map((f) =>
    framed(f, `${f}-update-card`, `The update · card, ${f}`, 'ShellUpdateCardView', card),
  ),
];
