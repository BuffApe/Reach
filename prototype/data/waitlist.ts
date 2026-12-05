/**
 * C-035's sample data: Maya's waitlist for Lumen Notes for Teams. The page's words (filled from her
 * website and the brain), the reward in her words (Reach never pays it, Q10), the line a week after
 * it went on, the top of the line, who went to the end and why, and a visitor on the page. People
 * on the page give an email and, if they like, a first name (C-136), and each place keeps the
 * person it made; the line names them by email. Made up, never real; no clock.
 */
import { WAITLIST_PAGE } from './playbooks-founders.ts';

/** The page, as her people see it. */
export const waitlistWords = {
  product: 'Lumen Notes for Teams',
  pitch: 'Shared notes that sort themselves, so your whole team finds things by asking.',
  /** The reward, in her words: something she gives, never money from Reach. */
  reward: 'Early access, and your first three months free',
  /** What a new reward would say, when she changes it in a journey. */
  rewardNew: 'Early access, and your first month free',
  /** Places a confirmed friend moves someone up. */
  placesPerFriend: 5,
  address: `https://${WAITLIST_PAGE}`,
};

/** The code for her own site: the page in a frame, at her site's width. */
export const embedCode = `<iframe src="https://${WAITLIST_PAGE}?embed=1" title="Lumen Notes for Teams waitlist" width="100%" height="460"></iframe>`;

/** A milestone is told on Home when the confirmed count reaches it. */
export const MILESTONES = [100, 250, 500, 1000] as const;

/**
 * The line a week after she turned it on: everyone who joined, who confirmed (only they count),
 * who never confirmed (counted, never emailed again) and who went to the end of the line, by why.
 * Every sign-up got one confirmation email, and never a second.
 */
export const WAITLIST_WEEK = {
  joined: 312,
  confirmed: 248,
  unconfirmed: 51,
  back: { throwaway: 7, device: 4, burst: 2 },
  /** When 100 confirmed: four days after it went on, in her afternoon. */
  milestoneAt: '2026-11-22T21:40:00Z',
};

/** Confirmation emails that wait while her balance is empty: nobody loses a place. */
export const WAITING_CONFIRMS = 6;

/**
 * A place in the line, as the owner reads it: an email, how many friends confirmed, moved up by.
 * It keeps the first name they gave (empty when they left it so, C-136) and the person it made.
 */
export interface LineRow {
  id: string;
  email: string;
  first: string;
  personId: string;
  friends: number;
}

/** The top of the line a week on, by place. */
export const lineTop: readonly LineRow[] = [
  { id: 'wl-1', email: 'nadia.rahman@example.com', first: 'Nadia', personId: 'p-wl-1', friends: 9 },
  { id: 'wl-2', email: 'owen.clarke@example.com', first: 'Owen', personId: 'p-wl-2', friends: 6 },
  { id: 'wl-3', email: 'lucia.ferraro@example.com', first: '', personId: 'p-wl-3', friends: 5 },
  {
    id: 'wl-4',
    email: 'kenji.watanabe@example.com',
    first: 'Kenji',
    personId: 'p-wl-4',
    friends: 4,
  },
  { id: 'wl-5', email: 'grace.liu@example.com', first: '', personId: 'p-wl-5', friends: 3 },
];

/** Names the rest of the line is made from, so it runs as deep as she lets people in. */
const FIRST = [
  'amara',
  'ben',
  'chloe',
  'dev',
  'elena',
  'farid',
  'gus',
  'hana',
  'ivo',
  'jade',
  'kofi',
];
const LAST = ['adams', 'baptiste', 'costa', 'dubois', 'evans', 'fischer', 'grant'];

/**
 * The person at a place in the line (from 1): the top five as named above; below them, a made-up
 * address worked out from the place, so the line is the same every time and never runs out. A
 * friend or two moved the first of them up; further down, nobody has one confirmed yet.
 */
export function lineAt(place: number): LineRow {
  const top = lineTop[place - 1];
  if (top) return top;
  const n = place - lineTop.length - 1;
  // Eleven first names and seven last names: each place up to 77 gets its own pair.
  const first = FIRST[n % FIRST.length];
  const last = LAST[n % LAST.length];
  const round = Math.floor(n / (FIRST.length * LAST.length));
  // Every third leaves the first name empty, as people may.
  const given = n % 3 === 2 || !first ? '' : first.charAt(0).toUpperCase() + first.slice(1);
  return {
    id: `wl-p${place}`,
    email: `${first}.${last}${round ? round + 1 : ''}@example.com`,
    first: given,
    personId: `p-wl-p${place}`,
    friends: place <= 20 ? 2 : place <= 40 ? 1 : 0,
  };
}

/** The line from a place on: `count` people after the first `from`, in order. */
export const lineFrom = (from: number, count: number): LineRow[] =>
  Array.from({ length: Math.max(0, count) }, (_, i) => lineAt(from + i + 1));

/** Who went to the end of the line, and why: the first of each, by email. */
export const lineBack: readonly (LineRow & { why: 'throwaway' | 'device' | 'burst' })[] = [
  {
    id: 'wl-301',
    email: 'free.stuff@tempinbox.example',
    first: '',
    personId: 'p-wl-301',
    friends: 0,
    why: 'throwaway',
  },
  {
    id: 'wl-302',
    email: 'nadia.r2@example.com',
    first: 'Nadia',
    personId: 'p-wl-302',
    friends: 0,
    why: 'device',
  },
  {
    id: 'wl-303',
    email: 'a1b2c3@example.net',
    first: '',
    personId: 'p-wl-303',
    friends: 0,
    why: 'burst',
  },
];

/** How many she lets in, as the journey types it ("Let the first 50 in"). */
export const LET_IN = 50;

/** An invite works for a week; after it, the place stays theirs and she can let them in again. */
export const INVITE_DAYS = 7;

/** The invite each person she lets in gets, in her words: read whole before "Let 50 in". */
export const inviteEmail = {
  id: 'wl-invite',
  subject: 'You’re in: Lumen Notes for Teams',
  body: 'Hi, your place on the list came up: Lumen Notes for Teams is ready for you. Tap the button to start. Your invite works for a week, and your first three months are free.\n\nIf now isn’t a good time, do nothing: your place stays yours, and we’ll ask again.\n\nMaya',
};

/** Someone on her page: their email, the link a friend shared, their place once confirmed. */
export const visitor = {
  id: 'wl-249',
  email: 'ines.carvalho@example.com',
  /** A friend's link brought them: the code is all it carries, never the friend's name. */
  ref: 'K4Q2',
  /** Their own link to share, once confirmed. */
  code: 'M8R5',
};

/** A week on, a confirmed person checking their place: three friends moved them up. */
export const returning = { place: 57, friends: 3, code: 'T2W9' };

/** The page's link with a code, as a person copies it. */
export const shareLink = (code: string) => `${waitlistWords.address}?ref=${code}`;
