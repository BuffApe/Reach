// Milestone 2's domain scenes (C-011, with the email service's records from C-097), and home once
// people and her address are in (C-005).

import en from '../apps/app/src/i18n/en.ts';
import {
  type RecordPurpose,
  type ServiceRecord,
  sesRecords,
  smtpProvider,
} from './data/domain-records.ts';
import { BALANCE, PEOPLE, usd } from './data/facts.ts';
import { FROM_LOCAL, fromOf, serverAddress } from './data/mail-from-you.ts';
import { type DomainStatus, seen } from './domain-store.ts';
import { homePart } from './home-day.ts';
import { one, type Scene, tap, withStates } from './scene-kit.ts';
import { homeDay, homeMe } from './scenes-balance.ts';

// What the email service gives (C-097): SES's records in our cloud, each not checked yet; `at`
// says which ones the last check found. The words are the catalog's.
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
    found: false,
  }));

const records = rowsOf(sesRecords);

// Ready, mail goes from her shared hello@, and each line on it carries its name (C-139).
export const domain = {
  name: 'lumennotes.example',
  records,
  sender: `${FROM_LOCAL}@lumennotes.example`,
  from: fromOf('lumennotes.example'),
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

/**
 * A self-hosted Reach whose email service sends only from its own address, a mail server or Resend
 * (C-139): her mail goes from it with her name, so no record is asked for.
 */
export const serverSends = (state: DomainStatus, service = smtpProvider) => ({
  ...domain,
  state,
  records: [],
  server: { service, address: serverAddress },
});

/** Home once her first email went and her people are in, as the domain's steps see it. */
export const domainHome = {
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
    'Your address · a mail server, which sends from its own address',
    'DomainView',
    serverSends('records'),
  ),
  one('domain-ready', 'Your address · ready', 'DomainView', at('ready')),
  one('home-domain-next', 'Home · next: connect your own address', 'ShellHomeView', {
    ...domainHome,
    domain: 'none',
    next: 'domain',
  }),
  // Skipped, it still sends only to her: her own address stays next (START-19).
  one('home-domain-skipped', 'Home · domain skipped', 'ShellHomeView', {
    ...domainHome,
    domain: 'skipped',
    next: 'domain',
  }),
  one('home-update-next', 'Home · next: tell your beta users', 'ShellHomeView', {
    ...domainHome,
    domain: 'ready',
    next: 'update',
  }),
];
