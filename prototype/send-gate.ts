/**
 * What the gate finds for an update (C-014, C-063): who it reaches, what it costs, and each check.
 * Pure and from plain numbers, so the store and the screens agree on what may be sent.
 */
import { topicEntry } from './data/roster.ts';
import { updateOf } from './data/sends.ts';
import { DEFAULT_LIMIT, fatiguedAt, spamSignals } from './data/topics.ts';
import { costCents, tooManyShare } from './data/update.ts';
import { peopleNow } from './people-now.ts';
import type { Page } from './store.ts';

export interface GateIn {
  total: number;
  /** Agreed to the topic the update is about, by email. */
  agreed: number;
  /** Asked us to stop email: always skipped, and said so. */
  stopped?: number;
  /** Said no to the topic themselves (on her page): skipped, and said so. */
  declined?: number;
  addressSaved: boolean;
  balance: number;
  paused: boolean;
  /** Most emails one person gets in a week (C-063). */
  limit?: number;
  subject?: string;
  body?: string;
}

export interface Gate {
  agreed: number;
  total: number;
  skipped: number;
  /** Of the skipped, those who asked us to stop and those who said no; the rest haven't answered. */
  stopped: number;
  declined: number;
  /** Already got the most emails a week: skipped this time. */
  fatigued: number;
  limit: number;
  /** Who it reaches after the skips: agreed, less those at the limit. */
  reach: number;
  /** What looks like spam in the subject or the words: `subject`, `words`. */
  spam: string[];
  cost: number;
  /** What is left to spend, what would be left after it, and how much more it needs. */
  balance: number;
  left: number;
  shortBy: number;
  /** Too many never agreed: it is not sent at all. */
  tooMany: boolean;
  /** The postal address has not been given yet (C-063). */
  postal: boolean;
  /** The balance does not cover the cost. */
  short: boolean;
  paused: boolean;
  /** Nothing stops it. */
  ok: boolean;
}

/** The update as it would go now, to the people in her list: who it reaches and whom it skips. */
export const updateNow = (page: Page) =>
  updateOf(peopleNow(page.people), page.send.at, page.send.topic, page.send.subject);

/** The people the update reaches: the one count Topics, a person and this card share. */
export const updatesAgreed = (page: Page): number => updateNow(page).to.length;

/** What the gate finds for a page: her people, her topic, her address, her balance, her limit. */
export const gateNow = (page: Page): Gate => {
  const u = updateNow(page);
  const skipped = peopleNow(page.people).filter((p) => u.skipped.includes(p.id));
  return gateOf({
    total: u.to.length + u.skipped.length,
    agreed: u.to.length,
    stopped: skipped.filter((p) => p.consent.email.state === 'stopped').length,
    declined: skipped.filter((p) => topicEntry(p, page.send.topic).state === 'not-agreed').length,
    addressSaved: page.topics.addressSaved,
    balance: page.balance,
    paused: page.send.paused,
    limit: page.topics.limit,
    subject: page.send.subject,
    body: page.send.body,
  });
};

export function gateOf(g: GateIn): Gate {
  const skipped = Math.max(0, g.total - g.agreed);
  const limit = g.limit ?? DEFAULT_LIMIT;
  const fatigued = Math.min(g.agreed, fatiguedAt(limit));
  const tooMany = g.total > 0 && skipped / g.total > tooManyShare;
  // Too many never agreed: it goes to nobody, so nothing is taken.
  const reach = tooMany ? 0 : g.agreed - fatigued;
  const cost = costCents(reach);
  const postal = !g.addressSaved;
  const short = cost > g.balance;
  return {
    agreed: g.agreed,
    total: g.total,
    skipped,
    stopped: Math.min(skipped, g.stopped ?? 0),
    declined: Math.min(skipped - Math.min(skipped, g.stopped ?? 0), g.declined ?? 0),
    fatigued,
    limit,
    reach,
    spam: spamSignals(g.subject ?? '', g.body ?? ''),
    cost,
    balance: g.balance,
    left: Math.max(0, g.balance - cost),
    shortBy: Math.max(0, cost - g.balance),
    tooMany,
    postal,
    short,
    paused: g.paused,
    ok: !tooMany && !postal && !short && !g.paused && reach > 0,
  };
}
