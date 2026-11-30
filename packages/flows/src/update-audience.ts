import { AppError, type Ctx } from '@buffcore/server';
import { want } from './flow-step.ts';
import { AUDIENCE_MAX, AUDIENCE_PAGE } from './update-vocabulary.ts';
import type { ZONE_FROMS } from './vocabulary.ts';

/** The filter an audience is made of: a saved view, never a list she keeps. A tag for now (C-048's chips come later). */
export interface Filter {
  tag?: string;
}

/** A person as `contacts.audience` lists them: what an update needs to name them and to place them in time. */
export interface AudiencePerson {
  id: string;
  name: string;
  email: string | null;
  consent: string;
  zone: { name: string; from: (typeof ZONE_FROMS)[number] };
  heard: { source: string; evidence: string | null; at: string } | null;
}

interface AudiencePage {
  items: AudiencePerson[];
  nextCursor: string | null;
  total: number;
}

/** Where the time zones of the people an update reaches came from (Q8): how many from each. */
export interface ZoneCounts {
  file: number;
  area: number;
  business: number;
}

/** What `contacts` says of the audience now: how many fit the filter, how many agreed to the topic, and who. */
export interface Counted {
  total: number;
  agreed: number;
  zones: ZoneCounts;
  /** Every zone the people it reaches are in, so the time it starts and ends can be worked out. */
  zoneNames: string[];
  /** The people it reaches (the first `AUDIENCE_MAX`), newest first. */
  people: AudiencePerson[];
}

/** What `contacts` answers when it is not there: nobody, so nothing is counted and nothing can go. */
const NOBODY: AudiencePage = { items: [], nextCursor: null, total: 0 };

/**
 * One page of `contacts.audience`, asked by key: the people who fit the filter, and when a topic is given who
 * also agreed to it by email. Where `contacts` is not there the page is nobody.
 */
async function askPage(
  ctx: Ctx,
  filter: Filter,
  topic: string | null,
  limit: number,
  cursor?: string,
): Promise<AudiencePage> {
  const asked = await want<AudiencePage>(ctx, 'contacts.audience', {
    query: {
      ...(filter.tag ? { tag: filter.tag } : {}),
      ...(topic ? { topic } : {}),
      limit,
      ...(cursor ? { cursor } : {}),
    },
  });
  return 'done' in asked ? asked.done : NOBODY;
}

/** Group the people by where their zone came from. */
export function zonesOf(people: readonly AudiencePerson[]): ZoneCounts {
  const counts: ZoneCounts = { file: 0, area: 0, business: 0 };
  for (const one of people) {
    if (one.zone.from === 'file') counts.file += 1;
    else if (one.zone.from === 'area-code') counts.area += 1;
    else counts.business += 1;
  }
  return counts;
}

/**
 * Ask `contacts` who the audience is, by key (never a list kept here): the people who fit the filter and
 * agreed to the topic by email, a page at a time up to `AUDIENCE_MAX`, and how many fit the filter in all.
 * Where `contacts` is not there the audience is nobody.
 */
export async function countAudience(ctx: Ctx, filter: Filter, topic: string): Promise<Counted> {
  const everyone = await askPage(ctx, filter, null, 1);
  const people: AudiencePerson[] = [];
  let agreed = 0;
  let cursor: string | null = null;
  do {
    const page: AudiencePage = await askPage(
      ctx,
      filter,
      topic,
      AUDIENCE_PAGE,
      cursor ?? undefined,
    );
    agreed = page.total;
    people.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor && people.length < AUDIENCE_MAX);
  return {
    total: everyone.total,
    agreed,
    zones: zonesOf(people),
    zoneNames: [...new Set(people.map((one) => one.zone.name))].sort(),
    people,
  };
}

/** How many agreed to the topic now, and the first few of them by name: the one small question each view asks. */
export async function peekAudience(
  ctx: Ctx,
  filter: Filter,
  topic: string,
  limit: number,
): Promise<{ agreed: number; people: AudiencePerson[] }> {
  const page = await askPage(ctx, filter, topic, limit);
  return { agreed: page.total, people: page.items };
}

/** A topic as `contacts.get_topics` lists it. */
interface TopicRow {
  key: string;
}

/**
 * A topic must be one of the workspace's own, asked of `contacts` by key: another workspace's key, a removed
 * topic, or any key where `contacts` is not there is refused (400) and nothing is stored.
 */
export async function refuseForeignTopic(ctx: Ctx, topic: string): Promise<void> {
  const listed = await want<{ topics: TopicRow[] }>(ctx, 'contacts.get_topics', {});
  const own = 'done' in listed && listed.done.topics.some((one) => one.key === topic);
  if (!own) {
    throw new AppError({
      code: 'bad_request',
      status: 400,
      messageKey: 'flows.errors.notYourTopic',
    });
  }
}
