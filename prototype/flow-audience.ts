/**
 * Who a flow may go to, in her words (C-068): a marketing flow only to people who agreed to its
 * topic and haven't asked us to stop, with how many it reached and whom it skipped and why; a
 * receipt, a code or a reset to everyone it is for. From the one model (`data/facts.ts`).
 */
import { formatDate } from '@buffcore/i18n';
import type { FlowAudience } from '../apps/app/src/screens/FlowAudience.tsx';
import { byName, namesOf, sendOf, skippedNames } from './data/facts.ts';
import type { FlowRec } from './data/flows.ts';
import type { Person } from './data/people.ts';
import { topicEntry } from './data/roster.ts';
import type { Common } from './screen-common.ts';
import type { Page } from './store.ts';
import { topicsNow } from './topics-now.ts';
import { topicInSentence } from './topics-screens.tsx';

/**
 * Why someone is skipped, in the words their record uses: by email, or about one topic (a topic's
 * ask skips who already answered it, yes or no).
 */
export function whyOf(p: Person | undefined, c: Common, topic?: string): string {
  const e = p && topic ? topicEntry(p, topic) : p?.consent.email;
  const date = e?.at ? formatDate(c.locale, e.at, { dateStyle: 'medium' }) : '';
  if (e?.state === 'stopped' && e.at) return c.t('app.flows.why.stopped', { date });
  if (topic && e?.state === 'agreed' && e.at) return c.t('app.flows.why.yes', { date });
  return c.t(e?.state === 'not-agreed' ? 'app.flows.why.no' : 'app.flows.why.unknown');
}

/** "Hana Okafor: asked us to stop on Nov 14, 2026", for each name. */
export const skippedLines = (names: readonly string[], c: Common): string[] =>
  names.map((name) => c.t('app.flows.why', { name, why: whyOf(byName(name), c) }));

/**
 * An ask's audience, from her list as the page has it: its rule, how many it goes to and skips,
 * and each one skipped with why, from their own record (a stop since counts).
 */
export function askAudience(
  rule: 'consent' | 'topic',
  to: readonly Person[],
  skipped: readonly Person[],
  c: Common,
  topic?: string,
): FlowAudience {
  return {
    rule: c.t(`app.ask.audience.${rule}`),
    counts: c.t('app.ask.audience.counts', { to: to.length, skipped: skipped.length }),
    skipped: skipped.map((p) => c.t('app.flows.why', { name: p.name, why: whyOf(p, c, topic) })),
  };
}

/** The topic as a sentence says it ("product updates"). */
export const topicText = (page: Page, topic: string, c: Common): string => {
  const x = topicsNow(page).find((y) => y.id === topic);
  return x ? topicInSentence(x, c) : topic;
};

/** Her marketing flows that are on: what waits while updates can't go. Receipts and codes don't. */
export const marketingOn = (flows: readonly FlowRec[]): FlowRec[] =>
  flows.filter((f) => f.topic !== null && f.status !== 'off');

/** Those flows by name, in a sentence: 'your flows "Welcome new people" and "…"'. */
export function waitingFlows(page: Page, c: Common): string {
  const names = marketingOn(page.reaches.flows.list).map((f) =>
    c.t('app.flows.quoted', { name: f.name }),
  );
  const list = new Intl.ListFormat(c.locale, { style: 'long', type: 'conjunction' }).format(names);
  return c.t('app.flows.waitList', { n: names.length, names: list });
}

/** One flow's audience: its rule, how many it reached and skipped, and why. */
export function audienceOf(f: FlowRec, page: Page, c: Common): FlowAudience {
  const s = sendOf(f.id);
  if (f.topic === null) {
    return {
      rule: c.t('app.flows.audience.all'),
      counts: c.t('app.flows.audience.allCounts', { sent: f.sent }),
      skipped: [],
    };
  }
  const skipped = skippedNames(s);
  return {
    rule: c.t('app.flows.audience.topic', { topic: topicText(page, f.topic, c) }),
    counts: c.t('app.flows.audience.counts', { got: namesOf(s).length, skipped: skipped.length }),
    skipped: skippedLines(skipped, c),
  };
}
