/**
 * Topics, the postal address and what a person sees on the unsubscribe page (C-059, C-063, C-064).
 * Made up, never real. A business starts with three topics and can add its own. Every count about
 * a topic comes from `topicsOf`, so Topics, a person's grid, the update card and the public page
 * never say different numbers.
 */
import type { Channel, ConsentEntry, ConsentState } from './people.ts';

/** The three topics every business starts with. */
export const starters = ['newsletter', 'updates', 'offers'] as const;
export type StarterId = (typeof starters)[number];

/** A topic she added: her words for the name and the one line people read about it. */
export interface AddedTopic {
  id: string;
  name: string;
  about: string;
}

/** What she changed about any topic: its name, and its one line. */
export type Meta = Readonly<Record<string, { name?: string; about?: string }>>;

/**
 * Where a topic's count came from: the import's question, people's own answers on her page, or
 * nobody has answered yet.
 */
export type TopicFrom = 'import' | 'answers' | 'none';

/** A topic as the screens know it: a starter (named through `t()`) or one she added. */
export interface Topic {
  id: string;
  /** Her own name for it; a starter without one is named through `t()`. */
  name?: string;
  /** The line a person reads on the preference page; a starter without one has the default. */
  about?: string;
  /** Added by her (it can be removed); a starter cannot. */
  added: boolean;
  /** How many agreed to it, by email. */
  agreed: number;
  /** People who agreed to email and have not been asked about this topic. */
  askable: number;
  from: TopicFrom;
}

/** What the lists need to build the topics: hers, her edits, the counts, and who stopped. */
export interface TopicsIn {
  added: readonly AddedTopic[];
  meta: Meta;
  /** People who agreed to email. */
  emailAgreed: number;
}

/**
 * Her topics now. The import asked one question, "did they agree to email?", so a yes counts for
 * the newsletter and product updates; offers and any topic she added start with no answers, and the
 * people who agreed to email can be asked.
 */
export function topicsOf(i: TopicsIn): Topic[] {
  const edited = (t: Topic): Topic => ({ ...t, ...i.meta[t.id] });
  return [
    ...starters.map((id) =>
      edited({
        id,
        added: false,
        agreed: id === 'offers' ? 0 : i.emailAgreed,
        askable: id === 'offers' ? i.emailAgreed : 0,
        from: id === 'offers' ? 'none' : 'import',
      }),
    ),
    ...i.added.map((a) =>
      edited({
        id: a.id,
        name: a.name,
        about: a.about || undefined,
        added: true,
        agreed: 0,
        askable: i.emailAgreed,
        from: 'none',
      }),
    ),
  ];
}

/** The topic with this id, or none. */
export const topicById = (i: TopicsIn, id: string): Topic | undefined =>
  topicsOf(i).find((x) => x.id === id);

/**
 * What one person said about one topic on one channel, from what they said about the channel:
 * the newsletter and product updates follow the channel; offers and a topic she added have not been
 * asked, unless the person stopped everything.
 */
export function topicState(entry: ConsentEntry, topic: Topic, _channel: Channel): ConsentState {
  if (entry.state === 'stopped') return 'stopped';
  if (topic.id === 'offers' || topic.added) return 'unknown';
  return entry.state;
}

/** The business's postal address, as a person would write it (sample, never real). */
export const sampleAddress = '12 Main Street, Suite 4\nBrooklyn, NY 11201';

/** The person on the unsubscribe page, and the topics they have turned off. */
export const visitor = {
  email: 'priya.nair@example.com',
  id: '01928c6e-7000-7000-8000-000000000101',
  off: ['offers'] as readonly string[],
};

/** When the people were imported: the answer to "did they agree to email?" came with them. */
export const IMPORT_ON = '2026-11-15T15:10:00Z';
/** Where a yes from her import came from, as a person's consent says it. */
export const IMPORT_YES = 'Yes in your import file';
/** Where a yes came from when she said the blanks in her file agreed. */
export const SAID_YES = 'You said they agreed, at import';

/**
 * When the person on the public page unsubscribes from everything: Priya, from the link in the
 * footer of the update, after it reached her at 10 AM her time and she opened it.
 */
export const STOP_ON = '2026-11-19T18:40:00Z';
export const STOP_FROM = 'Unsubscribe page';

/** When she saved her choices on the same page, a few minutes before, and where her answers came from. */
export const CHOSE_ON = '2026-11-19T18:35:00Z';
export const CHOSE_FROM = 'From your page';

/** An unsubscribe link keeps working this many days; never fewer than 30. */
export const LINK_DAYS = 90;

/** The ask about a topic goes tomorrow at ten, to people who agreed to email and haven't answered. */
export const ASK_ON = '2026-11-19T15:00:00Z';

/** Emails a person got this week, by how many: the fatigue check counts those at the limit. */
export const week = [
  { sent: 4, people: 6 },
  { sent: 2, people: 31 },
] as const;

/** The most emails a person gets in a week, to start with; she can raise or lower it. */
export const DEFAULT_LIMIT = 5;
export const LIMITS = [2, 3, 5, 7] as const;

/** How many people already got `limit` or more emails this week, and are skipped. */
export const fatiguedAt = (limit: number): number =>
  week.filter((w) => w.sent >= limit).reduce((sum, w) => sum + w.people, 0);

/** What the spam check looks for in the subject and the words: each is one signal, and a fix. */
export function spamSignals(subject: string, body: string): string[] {
  const out: string[] = [];
  const shouting = subject.split(/\s+/).some((w) => w.length > 3 && w === w.toUpperCase());
  if (shouting || /!{2,}/.test(subject)) out.push('subject');
  if (/\b(free money|act now|100% free|winner)\b/i.test(`${subject} ${body}`)) out.push('words');
  return out;
}
