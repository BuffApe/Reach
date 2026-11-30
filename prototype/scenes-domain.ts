// Milestone 2's domain scenes (C-011, with the email service's records from C-097), and home once
// people and her address are in (C-005).

import en from '../apps/app/src/i18n/en.ts';
import {
  type RecordPurpose,
  type ServiceRecord,
  sesRecords,
  smtpChecks,
  smtpProvider,
} from './data/domain-records.ts';
import { BALANCE, PEOPLE, usd } from './data/facts.ts';
import { type DomainStatus, seen } from './domain-store.ts';
import { homePart } from './home-day.ts';
import { one, type Scene, tap, withStates } from './scene-kit.ts';
import { homeDay, homeMe } from './scenes-balance.ts';

// What the email service gives (C-097): SES's records in our cloud, or plain SMTP's two checks,
// each not checked yet; `at` says which ones the last check found. The words are the catalog's.
const PURPOSE: Record<RecordPurpose, string> = {
  sign: en['app.domain.purpose.sign'],
  bounces: en['app.domain.purpose.bounces'],
  allowed: en['app.domain.purpose.allowed'],
  policy: en['app.domain.purpose.policy'],
  receive: en['app.domain.purpose.receive'],
};
const rowsOf = (list: readonly ServiceRecord[]) =>
  list.map((r) => ({
    id: r.id,
    purpose: PURPOSE[r.purpose],
    type: r.type,
    name: r.name,
    value: r.value,
    priority: r.priority,
    hint: r.value ? undefined : en['app.domain.spfHint'],
    found: false,
  }));

const records = rowsOf(sesRecords);

export const domain = {
  name: 'lumennotes.example',
  records,
  sender: 'maya@lumennotes.example',
  onName: tap,
  onStart: tap,
  onCheck: tap,
  onSkip: tap,
  onDone: tap,
  onCopy: tap,
  onShare: tap,
};

/** The domain as the last check left it: each record found or not, by the store's fake DNS. */
export const at = (state: DomainStatus) => ({
  ...domain,
  state,
  records: records.map((r) => ({ ...r, found: seen(state, r.id) })),
});

/** A self-hosted Reach on plain SMTP: no records from the service, so SPF and DMARC are checked. */
const smtp = (state: DomainStatus) => ({
  ...domain,
  state,
  provider: smtpProvider,
  records: rowsOf(smtpChecks).map((r) => ({ ...r, found: seen(state, r.id, 'smtp') })),
});

const home = {
  name: 'Maya',
  today: homeDay(),
  part: homePart(),
  me: homeMe,
  // The balance after the site read and her emails so far: the same as the next screen's.
  balance: usd(BALANCE),
  siteRead: true,
  emailSent: true,
  peopleCount: PEOPLE.total,
  onSelect: tap,
  onBalance: tap,
  onNext: tap,
  onPeople: tap,
};

export const domainScenes: Scene[] = [
  ...withStates('sending-domain', 'Your address · the records', 'DomainView', at('records')),
  one('domain-copied', 'Your address · copied', 'DomainView', {
    ...at('records'),
    // The first signing name, just copied: its button shows a check, with no toast.
    copied: records[0]?.name,
  }),
  one('domain-name', 'Your address · name it', 'DomainView', { ...at('none'), name: '' }),
  one('domain-checking', 'Your address · checking', 'DomainView', at('checking')),
  one('domain-waiting', 'Your address · not seen yet', 'DomainView', at('waiting')),
  one('domain-wrong', 'Your address · one record is wrong', 'DomainView', {
    ...at('wrong'),
    wrongId: 'dkim2',
  }),
  one(
    'domain-smtp',
    'Your address · a mail server that gives no records',
    'DomainView',
    smtp('records'),
  ),
  one(
    'domain-smtp-waiting',
    'Your address · no records given, one not seen yet',
    'DomainView',
    smtp('waiting'),
  ),
  one('domain-ready', 'Your address · ready', 'DomainView', at('ready')),
  one('home-domain-next', 'Home · next: connect your own address', 'ShellHomeView', {
    ...home,
    domain: 'none',
    next: 'domain',
  }),
  // Skipped, it still sends only to her: her own address stays next (START-19).
  one('home-domain-skipped', 'Home · domain skipped', 'ShellHomeView', {
    ...home,
    domain: 'skipped',
    next: 'domain',
  }),
  one('home-update-next', 'Home · next: tell your beta users', 'ShellHomeView', {
    ...home,
    domain: 'ready',
    next: 'update',
  }),
];
