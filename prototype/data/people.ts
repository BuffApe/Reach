/** Milestone 2's sample data: invented people and files, never real. `ape prototype data` reads it. */
import type { Kind } from './kinds.ts';

export type Channel = 'email' | 'text' | 'push';
export type ConsentState = 'agreed' | 'not-agreed' | 'stopped' | 'unknown';
export type Source = 'spreadsheet' | 'stripe' | 'events';
/** Where a time zone came from (Q8): the file or event, a US area code, or the business's own. */
export type ZoneFrom = 'file' | 'area-code' | 'business';

export interface ConsentEntry {
  state: ConsentState;
  /** Where we heard it ("Signup form", a file name); data, not a catalog string. */
  from?: string;
  at?: string;
}

export interface Person {
  id: string;
  name: string;
  email: string;
  phone?: string;
  tags: readonly string[];
  /** What they are to the business (C-115); left out, they are New until a member picks one. */
  kind?: Kind;
  /** Where they came from, and when they were added. */
  origin: { source: Source | 'signup'; detail: string; at: string };
  zone: { name: string; from: ZoneFrom };
  consent: Record<Channel, ConsentEntry>;
  /**
   * What they chose for a topic themselves, by email, on her public page (C-064): a yes or a no,
   * dated, with where it came from. A topic without one follows their answer to email.
   */
  topics?: Readonly<Record<string, ConsentEntry>>;
  /** Another record that may be the same person (C-006's merge suggestion). */
  mergeWith?: { name: string; email: string };
}

const unknown: ConsentEntry = { state: 'unknown' };
/** A yes in her beta file's Newsletter column, from the day it came in. */
const fileYes: ConsentEntry = {
  state: 'agreed',
  from: 'Yes in your import file',
  at: '2026-11-15T15:10:00Z',
};

/** The people the list shows; the rest of the 300 are the same shape. */
export const people: readonly Person[] = [
  {
    id: '01928c6e-7000-7000-8000-000000000101',
    name: 'Priya Nair',
    kind: 'investor',
    email: 'priya.nair@example.com',
    phone: '+1 415 555 0114',
    tags: ['beta user'],
    origin: { source: 'spreadsheet', detail: 'beta-users.csv', at: '2026-11-15T15:10:00Z' },
    zone: { name: 'America/Los_Angeles', from: 'file' },
    // Her file's Newsletter column said yes; it had no column about texts.
    consent: { email: fileYes, text: unknown, push: unknown },
    mergeWith: { name: 'P. Nair', email: 'pnair@example.net' },
  },
  {
    // In her beta list, and a paying customer since: Stripe's details joined his record.
    id: '01928c6e-7000-7000-8000-000000000102',
    name: 'Marcus Bell',
    kind: 'press',
    email: 'marcus.bell@example.com',
    tags: ['beta user', 'paying'],
    origin: { source: 'spreadsheet', detail: 'beta-users.csv', at: '2026-11-15T15:10:00Z' },
    zone: { name: 'America/New_York', from: 'business' },
    consent: { email: fileYes, text: unknown, push: unknown },
  },
  {
    id: '01928c6e-7000-7000-8000-000000000103',
    name: 'Tomas Rivera',
    kind: 'customer',
    email: 'tomas.rivera@example.com',
    phone: '+1 305 555 0160',
    tags: ['beta user'],
    origin: { source: 'spreadsheet', detail: 'beta-users.csv', at: '2026-11-15T15:10:00Z' },
    zone: { name: 'America/New_York', from: 'area-code' },
    consent: { email: unknown, text: unknown, push: unknown },
  },
  {
    id: '01928c6e-7000-7000-8000-000000000104',
    name: 'Hana Okafor',
    kind: 'customer',
    email: 'hana.okafor@example.com',
    tags: ['beta user'],
    origin: { source: 'events', detail: 'Lumen Notes app', at: '2026-11-14T14:12:00Z' },
    zone: { name: 'Europe/London', from: 'file' },
    // Her signup said nothing about email; that evening she turned email off in the app.
    consent: {
      email: { state: 'stopped', from: 'Lumen Notes app', at: '2026-11-14T18:30:00Z' },
      text: { state: 'not-agreed', from: 'Lumen Notes app', at: '2026-11-14T14:12:00Z' },
      push: unknown,
    },
  },
  {
    id: '01928c6e-7000-7000-8000-000000000105',
    name: 'Dana Whitfield',
    kind: 'customer',
    email: 'dana.whitfield@example.com',
    phone: '+1 212 555 0172',
    tags: ['beta user'],
    origin: { source: 'spreadsheet', detail: 'beta-users.csv', at: '2026-11-15T15:10:00Z' },
    zone: { name: 'America/New_York', from: 'area-code' },
    consent: { email: fileYes, text: unknown, push: unknown },
  },
  {
    id: '01928c6e-7000-7000-8000-000000000106',
    name: 'Lena Haugen',
    email: 'lena.haugen@example.com',
    tags: ['beta user'],
    origin: { source: 'spreadsheet', detail: 'beta-users.csv', at: '2026-11-15T15:10:00Z' },
    zone: { name: 'America/New_York', from: 'business' },
    consent: { email: unknown, text: unknown, push: unknown },
  },
  {
    id: '01928c6e-7000-7000-8000-000000000107',
    name: 'Omar Haddad',
    kind: 'partner',
    email: 'omar.haddad@example.com',
    tags: ['paying'],
    origin: { source: 'stripe', detail: 'Stripe', at: '2026-11-15T15:40:00Z' },
    zone: { name: 'America/Chicago', from: 'file' },
    // New to her list from Stripe, which says nothing about email: he hasn't answered.
    consent: { email: unknown, text: unknown, push: unknown },
  },
  {
    id: '01928c6e-7000-7000-8000-000000000108',
    name: 'Wen Zhao',
    kind: 'supplier',
    email: 'wen.zhao@example.com',
    tags: ['beta user'],
    origin: { source: 'events', detail: 'Lumen Notes app', at: '2026-11-14T15:05:00Z' },
    zone: { name: 'America/Los_Angeles', from: 'file' },
    consent: {
      email: { state: 'agreed', from: 'Lumen Notes app', at: '2026-11-14T15:05:00Z' },
      text: unknown,
      push: unknown,
    },
  },
];

export const tags = ['beta user', 'paying'] as const;

/**
 * Each named person's hue on the color wheel, as look C's comp and parts draw their face (Priya is
 * lilac): one hue per person, on every screen their face shows. Anyone not here has a hue drawn
 * from their name, always the same. A map by name, not a field: a face's color is not data the
 * list keeps.
 */
const HUES: Readonly<Record<string, number>> = {
  'Priya Nair': 280,
  'Marcus Bell': 50,
  'Tomas Rivera': 190,
  'Hana Okafor': 210,
  'Dana Whitfield': 150,
  'Lena Haugen': 340,
  'Omar Haddad': 15,
  'Wen Zhao': 95,
};

/** A person's hue for their face, or none (their face draws one from their name). */
export const hueFor = (name: string): number | undefined => HUES[name];

export interface Counts {
  agreed: number;
  notAgreed: number;
  stopped: number;
  unknown: number;
}

/** Nobody in yet: every count is zero. */
export const noCounts: Counts = { agreed: 0, notAgreed: 0, stopped: 0, unknown: 0 };

/** A spreadsheet column: what it is called in her file, an example from it, and what it means. */
export type Field = 'email' | 'name' | 'phone' | 'signedUp' | 'consent' | 'none';
export interface Column {
  header: string;
  sample: string;
  field: Field;
}

/** A row that can't be used, and why. */
export interface BadRow {
  row: number;
  reason: 'noEmail' | 'notAnEmail';
  /** A Stripe customer is named, never a row number. */
  name?: string;
}

/** What an import will do, shown before anything changes. */
export interface Review {
  rows: number;
  people: number;
  merged: number;
  unusable: readonly BadRow[];
  /** How many say "yes" to email in a consent column, and how many left it blank (all, with no column). */
  said: number;
  blank: number;
  /** Text consent from the file; push is never in a file. */
  textAgreed: number;
  /** What the people it brings said, per channel, from the list itself (none for a file not in it). */
  counts?: Record<Channel, Counts>;
}

export { badSheet, domain, sheet } from './people-sources.ts';

/** Her product's events (C-009): one source, its key, and what it sent. */
export const events = {
  source: 'Lumen Notes app',
  /** Shown once, masked after; made up. */
  key: 'rn_test_••••••3f9a',
  /** Its last characters, and when she made it: the screen keeps only these (START-18). */
  hint: '3f9a',
  madeAt: '2026-11-14T14:02:00Z',
  /** The whole key, the once it is shown, right after she makes it; made up. */
  madeKey: 'rn_test_sample_key_3f9a',
  /** Where her product sends its events: the ingest address on a made-up Reach. */
  ingest: 'https://api.reach.example/v1/ext/contacts/events',
  /** The latest first: an order 6 minutes ago and a trial 2 hours ago start the receipt and trial flows. */
  received: [
    {
      id: '01928c6e-7000-7000-8000-000000000205',
      name: 'order_paid',
      who: 'Dana Kim',
      at: '2026-11-18T09:12:00Z',
    },
    {
      id: '01928c6e-7000-7000-8000-000000000206',
      name: 'trial_ended',
      who: 'Ana Ruiz',
      at: '2026-11-18T07:18:00Z',
    },
    {
      // That evening she turned email off in the app: her product told us, and her record says so.
      id: '01928c6e-7000-7000-8000-000000000207',
      name: 'email_off',
      who: 'Hana Okafor',
      at: people[3]?.consent.email.at ?? '2026-11-14T18:30:00Z',
      consent: 'email: stopped',
    },
    {
      id: '01928c6e-7000-7000-8000-000000000201',
      name: 'signed_up',
      who: 'Wen Zhao',
      at: '2026-11-14T15:05:00Z',
      consent: 'email: agreed',
    },
    {
      id: '01928c6e-7000-7000-8000-000000000202',
      name: 'signed_up',
      who: 'Hana Okafor',
      at: '2026-11-14T14:12:00Z',
      consent: 'email: unknown', // her signup said nothing about email; that evening she turned it off
    },
  ] as { id: string; name: string; who: string; at: string; consent?: string }[],
  test: {
    id: '01928c6e-7000-7000-8000-000000000204',
    name: 'test_event',
    who: 'Test',
    at: '2026-11-15T16:00:00Z',
    consent: 'email: agreed',
  },
};
