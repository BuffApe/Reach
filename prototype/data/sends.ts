/**
 * Every email that went or will go (C-012 to C-069): each flow's, the codes and replies sent from a
 * template on their own, the update and the consent ask, with who got each and when. A marketing
 * send has a topic and goes only to people who agreed to it and haven't asked us to stop; a
 * receipt, a sign-in code, a reset or a reply goes to everyone it is for. The sends list, the
 * templates' "Last sent", the flows' counts, the results and the balance history all read this.
 * Made up, never real.
 */
import type { Person } from './people.ts';
import { agreesTo, askable, byName, everyone, from, namedNames, paying } from './roster.ts';

export type SendKind = 'flow' | 'template' | 'update' | 'ask';

export interface SendRec {
  id: string;
  kind: SendKind;
  /** The template it sends, and its name as the screens say it. */
  template: string;
  name: string;
  /** What a marketing send is about; `null` for receipts, codes, resets and replies. */
  topic: string | null;
  /** Who got each email, in order, by person id; a person can get several (receipts, codes). */
  to: string[];
  /** Who it would have reached but skipped, by person id. */
  skipped: string[];
  /** When the last one went, or when it will go. */
  at: string;
  went: boolean;
  /** Her product asked for each one with one call (C-137), not a flow or her own Send. */
  from?: 'product';
}

const id = (name: string): string => byName(name)?.id ?? name;
const ids = (names: readonly string[]) => names.map(id);
/** `n` emails over `people`, one after another, ending with `last`. */
const over = (people: readonly string[], n: number, last: string): string[] => {
  const rest = people.filter((p) => p !== last);
  return [...Array.from({ length: n - 1 }, (_, i) => rest[i % rest.length] ?? last), last];
};

/** Her own people from her file who agreed, beyond the named ones: who a flow's sample fills from. */
const filled = everyone.filter(
  (p) =>
    p.origin.source === 'spreadsheet' &&
    agreesTo(p, 'updates') &&
    !p.tags.includes('paying') &&
    !namedNames.has(p.name),
);

const signups = from('events');
const payers = paying();
const agreedPayers = payers.filter((p) => agreesTo(p, 'updates'));

/** The trial flow so far: 14 got the email after their trial ended; Tomas hasn't answered. */
const trialTo = [
  ...filled.slice(0, 11).map((p) => p.id),
  ...ids(['Dana Kim', 'Ines Duarte', 'Kofi Mensah']),
];

/** Every email that went, oldest last one first. */
export const sendsSoFar: SendRec[] = [
  {
    id: 'refund',
    kind: 'template',
    template: 'refund',
    name: 'Refund reply',
    topic: null,
    to: over(
      payers.map((p) => p.id),
      5,
      id('Marcus Bell'),
    ),
    skipped: [],
    at: '2026-11-16T13:30:00Z',
    went: true,
  },
  {
    id: 'trial',
    kind: 'flow',
    template: 'trial-nudge',
    name: 'Follow up after a trial ends',
    topic: 'updates',
    to: trialTo,
    skipped: ids(['Tomas Rivera']),
    at: '2026-11-17T16:20:00Z',
    went: true,
  },
  {
    id: 'welcome',
    kind: 'flow',
    template: 'welcome',
    name: 'Welcome new people',
    topic: 'updates',
    // Only people who signed up in her app; people she imported already know her.
    to: signups.filter((p) => agreesTo(p, 'updates')).map((p) => p.id),
    skipped: signups.filter((p) => !agreesTo(p, 'updates')).map((p) => p.id),
    at: '2026-11-17T14:12:00Z',
    went: true,
  },
  {
    id: 'thanks',
    kind: 'flow',
    template: 'thanks',
    name: 'Thank someone who pays',
    topic: 'updates',
    to: [...agreedPayers.map((p) => p.id).filter((x) => x !== id('Ana Ruiz')), id('Ana Ruiz')],
    skipped: payers.filter((p) => !agreesTo(p, 'updates')).map((p) => p.id),
    at: '2026-11-18T07:43:00Z',
    went: true,
  },
  {
    id: 'receipt',
    kind: 'flow',
    template: 'receipt',
    name: 'Receipt for every paid order',
    topic: null,
    to: over(
      payers.map((p) => p.id),
      126,
      id('Dana Kim'),
    ),
    skipped: [],
    at: '2026-11-18T09:12:00Z',
    went: true,
  },
  {
    id: 'code',
    kind: 'template',
    template: 'code',
    name: 'Login code',
    topic: null,
    to: over(
      everyone.map((p) => p.id),
      241,
      id('Ana Ruiz'),
    ),
    skipped: [],
    at: '2026-11-18T09:16:00Z',
    went: true,
  },
];

/** Who an update is for: her beta users, the tag her file and her app's signups gave them. */
export const AUDIENCE_TAG = 'beta user';

/**
 * An update to the people in `list`: of her beta users, those who agreed to its topic get it; the
 * rest are skipped, and nobody who asked us to stop is ever in it.
 */
export function updateOf(
  list: readonly Person[],
  at: string,
  topic = 'updates',
  name = 'The CSV export is live',
): SendRec {
  const beta = list.filter((p) => p.tags.includes(AUDIENCE_TAG));
  return {
    id: 'update',
    kind: 'update',
    template: 'csv-live',
    name,
    topic,
    to: beta.filter((p) => agreesTo(p, topic)).map((p) => p.id),
    skipped: beta.filter((p) => !agreesTo(p, topic)).map((p) => p.id),
    at,
    went: false,
  };
}

/** The update she is writing: her beta users who agreed to product updates, tomorrow at ten. */
export const updateSend: SendRec = updateOf(everyone, '2026-11-19T15:00:00Z');

/** The consent ask to the people in `list`: only those who haven't answered; nobody who stopped. */
export const askOf = (list: readonly Person[], at: string): SendRec => ({
  id: 'ask',
  kind: 'ask',
  template: 'ask',
  name: 'Do you still want to hear from us?',
  topic: null,
  to: askable(list).map((p) => p.id),
  skipped: list.filter((p) => p.consent.email.state === 'stopped').map((p) => p.id),
  at,
  went: false,
});

/** The consent ask, when she sends it now. */
export const askSend: SendRec = askOf(everyone, '2026-11-18T09:20:00Z');

/** Every send, went or will go. */
export const allSends: readonly SendRec[] = [...sendsSoFar, updateSend, askSend];

/** A flow's or a template's sends so far. */
export const sendOf = (key: string): SendRec | undefined =>
  sendsSoFar.find((s) => s.id === key || s.template === key);

/** How many emails a flow has sent so far. */
export const sentBy = (flow: string): number => sendOf(flow)?.to.length ?? 0;

/** The last message sent from a template: to whom, when, and how many so far. */
export function lastSent(template: string): { to: string; at: string; count: number } | undefined {
  const s = sendsSoFar.find((x) => x.template === template);
  const last = s?.to[s.to.length - 1];
  if (!s || !last) return undefined;
  return { to: everyone.find((p) => p.id === last)?.name ?? '', at: s.at, count: s.to.length };
}

/** The people one send reached, by name, without repeats, the latest first. */
export function namesOf(s: SendRec | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const pid of [...(s?.to ?? [])].reverse()) {
    if (seen.has(pid)) continue;
    seen.add(pid);
    out.push(everyone.find((p) => p.id === pid)?.name ?? '');
  }
  return out;
}

/** The people a send skipped, by name. */
export const skippedNames = (s: SendRec | undefined): string[] =>
  (s?.skipped ?? []).map((pid) => everyone.find((p) => p.id === pid)?.name ?? '');
