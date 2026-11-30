/**
 * Topics at the level of the page (C-059, C-064): what a person does on her public page goes on
 * their record. Saving writes each topic's yes or no, dated, from their page; unsubscribing from
 * everything is a stop for every topic and every channel. The page opens on what the record says.
 * People, Topics, a person's grid, the ask and the update all read that record (`people-now.ts`).
 */
import { STOP_FROM, STOP_ON, visitor } from './data/topics.ts';
import { withCounts } from './people-now.ts';
import type { Page } from './store.ts';
import { chosen, offNow } from './topics-now.ts';
import { reduceTopics, type TopicsAction, topicsScreen } from './topics-store.ts';

export function reduceTopicsPage(page: Page, action: TopicsAction): Page {
  const emailAgreed = page.people.consent.email.agreed;
  const next = reduceTopics(page.topics, action, emailAgreed);
  // Opening the page shows what they chose before, so they can change it again.
  const topics = action.type === 'topics-public' ? { ...next, off: offNow(page) } : next;
  const now = topics.status === 'unsubscribed';
  const rest = page.people.stops.filter((s) => s.id !== visitor.id);
  const stops = now ? [...rest, { id: visitor.id, at: STOP_ON, from: STOP_FROM }] : rest;
  const answers =
    action.type === 'topics-public-save' ? chosen(page, topics.off) : page.people.answers;
  return {
    ...page,
    topics,
    people: withCounts({ ...page.people, stops, answers }),
    screen: topicsScreen(action, page.topics, emailAgreed) ?? page.screen,
    fault: false,
  };
}
