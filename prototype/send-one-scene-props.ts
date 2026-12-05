// The props behind C-137's scenes, "Send one email from your product": Sources with the call
// beside the event to copy (her Password reset's, which no flow sends), her Password reset with its
// own call and Last sent, her Receipt opened by the flow that already sends it, Monthly notes with
// none, and Tomas's page with the reset her product sent him. Built with the app's English words
// (`send-one-props.ts`) from the sample in `data/product-sends.ts`. Sample text, in English.
import { whenShort } from '../apps/app/src/screens/inbox-words.ts';
import { rowWords } from '../apps/app/src/screens/templates-words.ts';
import { gridOf, STARTERS } from './consent-grid.ts';
import { usd } from './data/facts.ts';
import { INBOX_NOW } from './data/inbox.ts';
import { NOW } from './data/ledger.ts';
import { workspace } from './data/maya.ts';
import { events as c009, hueFor, type Person } from './data/people.ts';
import { lastEvents } from './data/product-data.ts';
import { productWeek, type SendRequest, tomasReset } from './data/product-sends.ts';
import { byName } from './data/roster.ts';
import { type SendRec, sendOf } from './data/sends.ts';
import { sampleData, templateById } from './data/templates.ts';
import { kindEn, kindOptionsEn } from './kind-words-en.ts';
import { recentFor } from './person-recent.ts';
import { exampleOf } from './product-data-props.ts';
import { ago, sources, w } from './product-data-scene-props.ts';
import { shell, tap } from './scene-kit.ts';
import { consentRows, people, person } from './scenes-list.ts';
import { groups } from './scenes-template-rows.ts';
import { costLine, template } from './scenes-templates.ts';
import { callFor, costOf, lastSentOf, lastWith, productRow } from './send-one-props.ts';

const now = Date.parse(NOW);
const inboxNow = Date.parse(INBOX_NOW);
const cost = costOf(w.locale);
const { t } = w;

/** Her product's resets this week, once they went. */
const after: SendRec[] = [productWeek];

const fromPerson = { state: 'filled', source: t('app.tpl.source.person') };
// Her product sends a reset with one call, so its link comes from that call, not an event (C-144).
const fromCall = { state: 'filled', source: t('app.tpl.source.call') };

/** Her Password reset as the store has it: the call's template. */
const resetRec = {
  id: 'reset',
  name: 'Password reset',
  variables: [
    { name: 'first name', value: 'Dana' },
    { name: 'reset link', value: sampleData['reset link'] ?? '' },
  ],
};

/** Sources (`/people/sources`): beside the event to copy, the call that sends a reset. */
export const sourcesSend = (newKey?: string) => ({
  ...sources(lastEvents, false),
  ...(newKey ? { newKey } : {}),
  example: exampleOf(newKey),
  send: callFor(resetRec, newKey),
  sendCost: cost,
});

/** The templates beside it on a computer: her Password reset's row counts her product's sends. */
const deskOf = (sends: readonly SendRec[]) => ({
  groups: groups.map((g) =>
    g.purpose !== 'transactional'
      ? g
      : {
          ...g,
          rows: g.rows.map((r) =>
            r.id !== 'reset' || sends.length === 0
              ? r
              : {
                  ...r,
                  last: rowWords(
                    t,
                    w.locale,
                    {
                      purpose: 'transactional',
                      last: lastWith(templateById('reset')?.last, 'reset', sends) ?? null,
                      usedBy: [],
                    },
                    now,
                  ),
                },
          ),
        },
  ),
  onOpen: tap,
  onNew: tap,
  open: 'reset',
});

/** Her Password reset (`/flows/templates/[id]`) before her product sent any: its call, Last sent. */
export const reset = {
  ...template,
  name: resetRec.name,
  subject: 'Reset your password',
  body: 'Hi {first name}, use this link to choose a new password: {reset link}',
  variables: resetRec.variables.map((v) => ({
    ...v,
    ...(v.name === 'first name' ? fromPerson : fromCall),
  })),
  line: 'support@lumennotes.example',
  facts: {
    who: t('app.tpl.who.reset'),
    link: t('app.tpl.link.noneYet'),
    connected: true,
    cost: costLine(0),
  },
  usedBy: t('app.tpl.usedBy.none'),
  saveNote: t('app.tpl.saveNote.callOnly'),
  versions: [{ n: 1, at: 'Nov 14, 2026', current: true }],
  previewSubject: 'Reset your password',
  send: { examples: callFor(resetRec), cost },
  lastSent: lastSentOf(w, 'reset', [], now, true),
  onCopy: tap,
  onNewKey: tap,
};

/** She just made a new key: the call carries it whole, for her server, beside the templates. */
export const resetApp = {
  ...reset,
  send: { examples: callFor(resetRec, c009.madeKey), whole: true, shown: 'fetch', cost },
  list: deskOf([]),
};

/** Tomas's reset went: the preview and the call are his, and Last sent counts it. */
export const resetSent = {
  ...reset,
  variables: reset.variables.map((v) =>
    v.name === 'first name'
      ? { ...v, value: 'Tomas' }
      : { ...v, value: String(tomasReset.data.reset_link) },
  ),
  // Said from the inbox's now, as Sent and the thread say it: one email, one time (C-144).
  previewFrom: t('app.tpl.previewFrom.send', {
    who: tomasReset.to.name,
    time: whenShort(w.locale, tomasReset.at, inboxNow, workspace.timeZone),
  }),
  send: { examples: callFor(resetRec, undefined, tomasReset), cost },
  lastSent: lastSentOf(w, 'reset', after, inboxNow, true),
  facts: {
    ...reset.facts,
    link: t('app.tpl.link.on', {
      // Her product's newest send, a minute before now, as the app's facts say it.
      when: ago(Math.round((now - Date.parse(tomasReset.at)) / 60_000)),
    }),
    cost: costLine(productWeek.to.length),
  },
};

/** The same on a computer, the templates beside it: her Password reset's row counts them too. */
export const resetCounted = { ...resetSent, list: deskOf(after) };

/** Her Receipt: its flow already sends it, so the call is for what the flow doesn't cover. */
const receiptFlow = sendOf('receipt');
export const receipt = {
  ...template,
  // Its total comes with the paid order's event, or with her product's call for the rest (C-144).
  variables: template.variables.map((v) =>
    v.name === 'order total' ? { ...v, source: t('app.tpl.source.eventOrCall') } : v,
  ),
  send: {
    examples: callFor({ id: 'receipt', name: template.name, variables: template.variables }),
    flows: { names: template.usedBy, count: 1 },
    cost,
  },
  saveNote: t('app.tpl.saveNote.call', { flows: template.usedBy }),
  lastSent: lastSentOf(w, 'receipt', receiptFlow ? [receiptFlow] : [], now, true),
  onCopy: tap,
  onNewKey: tap,
};

/** Monthly notes, a newsletter: no call, only why, in one line under the test. */
export const monthly = {
  ...template,
  name: 'Monthly notes',
  subject: 'What changed in {product}',
  body: 'Hi {first name}, here is what changed this month in {product}.',
  variables: template.variables.filter((v) => v.name !== 'order total'),
  line: 'hello@lumennotes.example',
  facts: undefined,
  usedBy: t('app.tpl.usedBy.none'),
  email: { ...template.email, unsubscribe: 'Unsubscribe or choose what you hear about' },
  saveNote: t('app.tpl.saveNote.none'),
  versions: [{ n: 1, at: 'Nov 14, 2026', current: true }],
  previewSubject: 'What changed in Lumen Notes',
  send: {},
  lastSent: lastSentOf(w, 'monthly', [], now, false),
  onCopy: tap,
  onNewKey: tap,
};

const tomas = byName('Tomas Rivera') as Person;

/** Tomas's page (`/people/[id]`): the reset her product sent him beside his conversation. */
export function tomasPage(send: SendRequest) {
  // Said as Sent says it, from the inbox's now: one email, one time (C-144).
  const row = productRow(
    w,
    send,
    { name: resetRec.name, subject: reset.subject },
    tomas.name,
    INBOX_NOW,
  );
  const { since, recent } = recentFor(tomas.name, t, 'en-US', [row]);
  return {
    ...shell,
    ...person,
    name: tomas.name,
    hue: hueFor(tomas.name),
    email: tomas.email,
    phone: tomas.phone,
    tags: tomas.tags,
    kind: { id: 'customer', label: kindEn('customer'), options: kindOptionsEn },
    origin: 'Brought in from beta-users.csv',
    zone: 'Eastern Time',
    zoneFrom: 'Guessed from their phone area code',
    since,
    recent: recent ? { ...recent, onOpen: tap, onAddMoney: tap } : undefined,
    consent: consentRows(tomas),
    grid: gridOf(tomas, STARTERS),
    mergeWith: undefined,
    mergeName: undefined,
    mergeEmail: undefined,
  };
}

/** Held: her balance was empty, so the rail says $0.00 too. */
export const tomasHeldPage = (send: SendRequest) => ({ ...tomasPage(send), balance: usd(0) });

/** On a computer, beside her people, Tomas chosen. */
export const tomasBeside = (send: SendRequest) => ({
  ...shell,
  ...people,
  chosen: tomas.id,
  person: tomasPage(send),
});
