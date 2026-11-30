/**
 * Everyone in her list on Nov 18, 2026: the one list every screen counts from (C-006 to C-068).
 * Each person has where they came from (her beta-users.csv, Stripe, or signing up in her app), what
 * they said per channel and where that answer came from, and any stop. "287 agreed", "12 haven't
 * answered", "Asked us to stop 1" and each import's review are computed here, never typed.
 * Made up, never real.
 */
import type { Kind as PersonKind } from './kinds.ts';
import { moreNames } from './more-people.ts';
import {
  type Channel,
  type ConsentEntry,
  type Counts,
  noCounts,
  type Person,
  people,
  type Source,
  type ZoneFrom,
} from './people.ts';
import { IMPORT_ON, IMPORT_YES } from './topics.ts';

/** When Stripe's customers came in, and where a signup's yes came from. */
export const STRIPE_ON = '2026-11-15T15:40:00Z';
export const APP = 'Lumen Notes app';

type Kind = 'csv-yes' | 'csv-blank' | 'signup-yes' | 'stripe-new';

/** Named people the flows and results show, beyond the eight with full records. */
const named: [string, Kind][] = [
  ['Ana Ruiz', 'csv-yes'],
  ['Dana Kim', 'csv-yes'],
  ['Theo Park', 'csv-yes'],
  ['Leo Marsh', 'csv-yes'],
  ['Ines Duarte', 'csv-yes'],
  ['Kofi Mensah', 'csv-yes'],
  ['Ravi Menon', 'csv-yes'],
  ['Sofia Lindqvist', 'csv-yes'],
  ...[
    'Hugo Lambert',
    'Mei Chen',
    'Rosa Alvarez',
    'Felix Braun',
    'Nadia Haddad',
    'Lucia Romano',
    'Tariq Aziz',
    'Elif Kaya',
    'Jonas Berg',
    'Amara Okoye',
  ].map((n): [string, Kind] => [n, 'csv-yes']),
  ['Owen Price', 'csv-blank'],
  ['Sven Larsen', 'csv-blank'],
  ['Jamal Reid', 'signup-yes'],
];

/**
 * What the team had made of them by Nov 18 (C-115): her beta users and Stripe's are customers, two
 * are partners, and Kofi is still New, with nothing yet to go on.
 */
const KIND_OF: Readonly<Record<string, PersonKind | null>> = {
  'Ravi Menon': 'partner',
  'Nadia Haddad': 'partner',
  'Kofi Mensah': null,
};

/** How many of each come from the generator, so the whole list is 300. */
const MORE: Record<Kind, number> = {
  'csv-yes': 228,
  'csv-blank': 5,
  'signup-yes': 36,
  'stripe-new': 2,
};

/** Paying customers in Stripe, beyond Marcus, Omar and the named ones below. */
const PAYING_NAMED = ['Ana Ruiz', 'Dana Kim', 'Jamal Reid'];
const PAYING_MORE = 18;
/** Where the agreed people's time zones come from, among the generated ones. */
const ZONE_AREA = 59;
const ZONE_BUSINESS = 14;

const unknown: ConsentEntry = { state: 'unknown' };
const idOf = (n: number) => `01928c6e-7000-7000-8000-${String(1000 + n).padStart(12, '0')}`;
const emailOf = (name: string) => `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`;

/** A signup's time: spread from Nov 14 at 9:10 AM to Nov 17 in the evening (her time). */
const signedUpAt = (i: number) =>
  new Date(Date.parse('2026-11-14T14:10:00Z') + i * 2 * 3600_000).toISOString();

function make(n: number, name: string, kind: Kind, zone: ZoneFrom, i: number): Person {
  const at = kind === 'stripe-new' ? STRIPE_ON : kind === 'signup-yes' ? signedUpAt(i) : IMPORT_ON;
  const source: Person['origin'] =
    kind === 'stripe-new'
      ? { source: 'stripe', detail: 'Stripe', at }
      : kind === 'signup-yes'
        ? { source: 'events', detail: APP, at }
        : { source: 'spreadsheet', detail: 'beta-users.csv', at };
  const email: ConsentEntry =
    kind === 'csv-yes'
      ? { state: 'agreed', from: IMPORT_YES, at }
      : kind === 'signup-yes'
        ? { state: 'agreed', from: APP, at }
        : unknown;
  return {
    id: idOf(n),
    name,
    email: emailOf(name),
    tags: kind === 'stripe-new' ? ['paying'] : ['beta user'],
    ...(KIND_OF[name] === null ? {} : { kind: KIND_OF[name] ?? 'customer' }),
    origin: source,
    zone: { name: zone === 'file' ? 'America/Chicago' : 'America/New_York', from: zone },
    consent: { email, text: unknown, push: unknown },
  };
}

function build(): Person[] {
  const taken = [...people.map((p) => p.name), ...named.map(([n]) => n)];
  const out: Person[] = [...people];
  named.forEach(([name, kind], i) => {
    out.push(make(i, name, kind, 'file', i));
  });
  let n = named.length;
  let from = 0;
  let agreedSoFar = 0;
  for (const kind of Object.keys(MORE) as Kind[]) {
    const names = moreNames(MORE[kind], taken, from);
    from += 40;
    taken.push(...names);
    names.forEach((name, i) => {
      const yes = kind === 'csv-yes' || kind === 'signup-yes';
      const k = yes ? agreedSoFar++ : -1;
      const zone: ZoneFrom =
        k >= 0 && k < ZONE_AREA
          ? 'area-code'
          : k >= ZONE_AREA && k < ZONE_AREA + ZONE_BUSINESS
            ? 'business'
            : 'file';
      out.push(make(n++, name, kind, zone, kind === 'signup-yes' ? i + 1 : i));
    });
  }
  // Paying customers: their Stripe details are on their record.
  const payingMore = out
    .filter((p) => p.origin.source === 'spreadsheet' && p.consent.email.state === 'agreed')
    .filter((p) => !people.includes(p) && !named.some(([x]) => x === p.name))
    .slice(0, PAYING_MORE)
    .map((p) => p.id);
  return out.map((p) =>
    PAYING_NAMED.includes(p.name) || payingMore.includes(p.id)
      ? { ...p, tags: [...p.tags, 'paying'] }
      : p,
  );
}

/** Everyone, in the order they came in: her detailed sample first. */
export const everyone: readonly Person[] = build();

/** The people the screens name on their own; the generated rest fill the counts. */
export const namedNames: ReadonlySet<string> = new Set([
  ...people.map((p) => p.name),
  ...named.map(([n]) => n),
]);

export const byName = (name: string): Person | undefined => everyone.find((p) => p.name === name);
export const byId = (id: string): Person | undefined => everyone.find((p) => p.id === id);

/** The people who came in from one place: her file, Stripe (new to her list), or her app. */
export const from = (source: Source): Person[] =>
  everyone.filter((p) => p.origin.source === source);

/** How many agreed, said no, asked us to stop and haven't answered, on one channel. */
export function countsOf(list: readonly Person[], ch: Channel): Counts {
  const c = { ...noCounts };
  for (const p of list) {
    const s = p.consent[ch].state;
    if (s === 'agreed') c.agreed++;
    else if (s === 'not-agreed') c.notAgreed++;
    else if (s === 'stopped') c.stopped++;
    else c.unknown++;
  }
  return c;
}

/** Every channel's counts for a list. */
export const consentOf = (list: readonly Person[]): Record<Channel, Counts> => ({
  email: countsOf(list, 'email'),
  text: countsOf(list, 'text'),
  push: countsOf(list, 'push'),
});

/** Has asked us to stop email. */
export const stoppedEmail = (p: Person) => p.consent.email.state === 'stopped';

/**
 * What one person said about one topic by email, the one answer every screen and send reads: a stop
 * from everything wins; then what they chose themselves on her page; then the newsletter and product
 * updates follow their yes to email (what the import and signup asked), and offers and her own
 * topics have not been asked.
 */
export function topicEntry(p: Person, topic: string): ConsentEntry {
  const email = p.consent.email;
  if (email.state === 'stopped') return email;
  const own = p.topics?.[topic];
  if (own) return own;
  return topic === 'newsletter' || topic === 'updates' ? email : { state: 'unknown' };
}

/** Agreed to a topic by email. */
export const agreesTo = (p: Person, topic: string): boolean =>
  topicEntry(p, topic).state === 'agreed';

/** Agreed to email and hasn't answered about this topic: who the topic's ask may go to. */
export const askableFor = (p: Person, topic: string): boolean =>
  p.consent.email.state === 'agreed' && topicEntry(p, topic).state === 'unknown';

/** Haven't answered about email and haven't asked us to stop: who an ask may go to. */
export const askable = (list: readonly Person[] = everyone): Person[] =>
  list.filter((p) => p.consent.email.state === 'unknown');

/** Her paying customers, from Stripe. */
export const paying = (): Person[] => everyone.filter((p) => p.tags.includes('paying'));

/** Where the agreed people's time zones come from: her file, a phone's area code, or her own. */
export function zonesOf(list: readonly Person[]): Record<ZoneFrom, number> {
  const z: Record<ZoneFrom, number> = { file: 0, 'area-code': 0, business: 0 };
  for (const p of list) z[p.zone.from]++;
  return z;
}
