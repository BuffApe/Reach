// The pieces the update card's scenes share (C-014, C-015): the email as it will arrive, the numbers
// its sentences use, and the checks with what each one looked at. Sample text, in English.

import { agreedOf } from '../apps/app/src/screens/update-words.ts';
import { minimumCents } from './data/balance.ts';
import {
  AFTER_DRAFT,
  AFTER_SEND,
  DEFAULT_LIMIT,
  DRAFT_CENTS,
  everyone,
  SEND_CENTS,
  TOO_MANY,
  UPDATE,
  updateSend,
  usd,
  WAITING_FLOWS,
} from './data/facts.ts';
import { hueFor } from './data/people.ts';
import { PAUSE_AT, risky, suppressed, tooManyShare } from './data/update.ts';
import { shell, tap } from './scene-kit.ts';

export const subject = 'The CSV export is live';
export const body =
  "Hi there,\n\nSome of you asked for a way to take your notes with you, so here it is: you can now export every note as one CSV file, from Settings. Open it in any spreadsheet to back it up, search it, or move your notes somewhere else.\n\nIf anything looks off, reply to this email and I'll look into it myself.";

export const email = {
  from: 'Maya · Lumen Notes <hello@lumennotes.example>',
  layout: 'Lumen Notes',
  style: 'bold',
  logo: true,
  signature: 'Maya\nLumen Notes',
  address: '12 Main Street, Suite 4\nBrooklyn, NY 11201',
};

/** The numbers the card's sentences use, with the balance after the draft: all from the one set of facts. */
export const facts = {
  agreed: String(UPDATE.agreed),
  total: String(UPDATE.audience),
  skipped: String(UPDATE.skipped),
  balance: usd(AFTER_DRAFT),
  cost: usd(SEND_CENTS),
  left: usd(AFTER_SEND),
  shortBy: usd(0),
  minimum: usd(minimumCents),
  share: new Intl.NumberFormat('en-US', { style: 'percent' }).format(tooManyShare),
  need: String(agreedOf(tooManyShare).need),
  per: String(agreedOf(tooManyShare).per),
  first: '5:00 AM',
  last: '1:00 PM',
  draftCost: usd(DRAFT_CENTS),
  sentAt: 'Sent Nov 19, 2026, from 5:00 AM to 1:00 PM your time',
};

const pass = (id: string, label: string, detail: string) => ({
  id,
  label,
  status: 'pass',
  detail,
});
/** The To row: how many get it; the topic is its own line under it. */
export const audience = (agreed: number) => `${agreed} people`;

export const clear = [
  pass(
    'consent',
    'Consent and topic',
    `${UPDATE.agreed} of your ${UPDATE.audience} beta users agreed to hear about product updates. Reach doesn't send when more than ${tooManyShare * 100}% of them haven't.`,
  ),
  pass(
    'quiet',
    'Quiet hours',
    'Nobody gets it between 9:00 PM and 8:00 AM their time: they wait until 8:00 AM.',
  ),
  pass(
    'fatigue',
    'Not too many emails',
    `Your limit is ${DEFAULT_LIMIT} a week, and nobody has already got ${DEFAULT_LIMIT} emails from you this week.`,
  ),
  pass(
    'spam',
    'Spam signals',
    'We checked the subject and the words for shouting and phrases inboxes treat as spam. Nothing found.',
  ),
  pass(
    'unsubscribe',
    'Unsubscribe link',
    'Every email has a link to unsubscribe or choose topics, in the footer of the email above.',
  ),
  pass('postal', 'Postal address', 'Your postal address is in the footer of the email above.'),
];
export const postalBlocked = {
  id: 'postal',
  label: 'Postal address',
  status: 'blocked',
  detail: 'The law asks for it in every marketing email, and yours is missing.',
  fixLabel: 'Add your address',
  onFix: tap,
};

/** The first few people it goes to, as faces before the count: from the list, each in their own hue. */
export const faces = everyone
  .filter((p) => updateSend.to.includes(p.id))
  .slice(0, 3)
  .map((p) => ({ name: p.name, hue: hueFor(p.name) }));

export const card = {
  ...shell,
  // After the draft is written: the rail and the card say the same balance.
  balance: usd(AFTER_DRAFT),
  subject,
  draft: body,
  faces,
  people: audience(UPDATE.agreed),
  topic: 'Product updates',
  // Who is held back; why each is, by name, is on the screen the line opens.
  skipped: `${UPDATE.skipped} held back: they haven’t agreed`,
  time: 'Tomorrow, 10:00 AM their time',
  cost: usd(SEND_CENTS),
  facts,
  email,
  waits: WAITING_FLOWS,
  checks: clear,
  delivery: 'draft',
  onLater: tap,
  onNow: tap,
  onUndo: tap,
  onTopUp: tap,
  onRelease: tap,
  onResults: tap,
  onRecipients: tap,
  onUnagreed: tap,
  onFatigued: tap,
  onAsk: tap,
  onEdit: tap,
  onPaused: tap,
};

/** One sentence for what a pause stops, and what triggered it: Home and Results say it the same. */
const per = (x: { n: number; per: number }) =>
  `${x.n.toLocaleString('en-US')} in ${x.per.toLocaleString('en-US')}`;
export const pauseBody = `Sending paused because ${risky.bounced} of ${risky.sent} bounced (it pauses above ${per(PAUSE_AT.bounced)}) and ${risky.complaints} marked it as spam (above ${per(PAUSE_AT.complaints)}). Reach has stopped emailing those ${suppressed} addresses, so Resume won't send to them. Receipts, sign-in codes and password resets still go. Updates, and ${WAITING_FLOWS}, wait.`;

/** Short and held, a month on: what her receipts and codes left, from the history. */
export const shortOf = (cents: number) => ({
  ...facts,
  balance: usd(cents),
  left: usd(0),
  shortBy: usd(SEND_CENTS - cents),
});

/**
 * Her file came in without its Newsletter column: only her app's signups agreed. Nothing goes, so
 * nothing is taken, and the balance stays what it was after the draft.
 */
const skippedMany = `${TOO_MANY.skipped} held back: they haven’t agreed`;
export const tooManyCard = {
  ...card,
  balance: usd(TOO_MANY.balance),
  faces: [],
  people: 'Nobody, until more agree',
  topic: undefined,
  skipped: skippedMany,
  cost: usd(0),
  facts: {
    ...facts,
    agreed: String(TOO_MANY.agreed),
    total: String(TOO_MANY.audience),
    skipped: String(TOO_MANY.skipped),
    balance: usd(TOO_MANY.balance),
    cost: usd(0),
    left: usd(TOO_MANY.balance),
  },
  tooMany: true,
  checks: [
    {
      id: 'consent',
      label: 'Consent and topic',
      status: 'blocked',
      detail: `Only ${TOO_MANY.agreed} of ${TOO_MANY.audience} people agreed to hear about product updates.`,
      fixLabel: 'See who did not agree',
      onFix: tap,
    },
    ...clear.slice(1),
  ],
};
