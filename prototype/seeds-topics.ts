/**
 * Topics, the postal address and the public pages as named states (C-059, C-063, C-064). Each is
 * built by playing real store actions, from her list in and the first email sent.
 */
import { DEFAULT_LIMIT, FATIGUE_LIMIT } from './data/facts.ts';
import { people } from './data/people.ts';
import { sampleAddress } from './data/topics.ts';
import { seedSend } from './seeds-send.ts';
import { type Action, type Page, reduce } from './store.ts';

export type TopicsState =
  | 'topics-start'
  | 'topics-added'
  | 'topics-adding'
  | 'topics-removed'
  | 'topic-open'
  | 'topic-none'
  | 'topic-asked'
  | 'limits'
  | 'card-fatigue'
  | 'card-spam'
  | 'person-topics'
  | 'person-stopped'
  | 'postal-ask'
  | 'postal-saved'
  | 'public-choosing'
  | 'public-saved'
  | 'public-gone'
  | 'public-expired'
  | 'public-confirmed';

const T = 'prototype.group.topics';

/** The panel's words for each state. */
export const topicsStates = [
  { key: 'topics-start', label: 'prototype.state.topicsStart', group: T },
  { key: 'topics-added', label: 'prototype.state.topicsAdded', group: T },
  { key: 'topics-adding', label: 'prototype.state.topicsAdding', group: T },
  { key: 'topics-removed', label: 'prototype.state.topicsRemoved', group: T },
  { key: 'topic-open', label: 'prototype.state.topicOpen', group: T },
  { key: 'topic-none', label: 'prototype.state.topicNone', group: T },
  { key: 'topic-asked', label: 'prototype.state.topicAsked', group: T },
  { key: 'limits', label: 'prototype.state.limits', group: T },
  { key: 'card-fatigue', label: 'prototype.state.cardFatigue', group: T },
  { key: 'card-spam', label: 'prototype.state.cardSpam', group: T },
  { key: 'person-topics', label: 'prototype.state.personTopics', group: T },
  { key: 'person-stopped', label: 'prototype.state.personStopped', group: T },
  { key: 'postal-ask', label: 'prototype.state.postalAsk', group: T },
  { key: 'postal-saved', label: 'prototype.state.postalSaved', group: T },
  { key: 'public-choosing', label: 'prototype.state.publicChoosing', group: T },
  { key: 'public-saved', label: 'prototype.state.publicSaved', group: T },
  { key: 'public-gone', label: 'prototype.state.publicGone', group: T },
  { key: 'public-expired', label: 'prototype.state.publicExpired', group: T },
  { key: 'public-confirmed', label: 'prototype.state.publicConfirmed', group: T },
] as const;

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/** A page for one state; `base` is the workspace with its first email sent, on Home. */
export function seedTopics(state: TopicsState, inP: Page): Page {
  const topics = play(inP, { type: 'go', screen: 'topics' });
  // The public page is opened from the footer of the update, once it has reached her.
  const reached = seedSend('update-sent', inP);
  const added = play(
    topics,
    { type: 'topics-add' },
    { type: 'topics-name', name: 'Beta invites' },
    { type: 'topics-about', about: 'First look at new features, a few times a year.' },
    { type: 'topics-save' },
  );
  const first = people[0];
  const open = (page: Page): Page =>
    first ? play(page, { type: 'people-open', id: first.id }) : page;
  const gone = play(reached, { type: 'topics-public' }, { type: 'topics-public-all' });
  switch (state) {
    case 'topics-start':
      return topics;
    case 'topics-added':
      return added;
    case 'topics-adding':
      return play(topics, { type: 'topics-add' }, { type: 'topics-name', name: 'Beta invites' });
    case 'topics-removed':
      return play(added, { type: 'topics-remove' });
    case 'topic-open':
      return play(topics, { type: 'topics-open', id: 'updates' });
    case 'topic-none':
      return play(topics, { type: 'topics-open', id: 'offers' });
    case 'topic-asked':
      return play(topics, { type: 'topics-open', id: 'offers' }, { type: 'topics-ask' });
    case 'limits':
      return play(
        topics,
        { type: 'topics-limits' },
        { type: 'topics-limit', limit: DEFAULT_LIMIT },
      );
    case 'card-fatigue':
      return play(seedSend('update-card', inP), { type: 'topics-limit', limit: FATIGUE_LIMIT });
    case 'card-spam':
      return play(seedSend('update-card', inP), {
        type: 'send-subject',
        text: 'FREE MONEY!! Dark mode is here',
      });
    case 'person-topics':
      return open(added);
    case 'person-stopped':
      return open(gone);
    case 'postal-ask':
      return play(inP, { type: 'go', screen: 'postal' });
    case 'postal-saved':
      return play(
        inP,
        { type: 'go', screen: 'postal' },
        { type: 'topics-address', address: sampleAddress },
        { type: 'topics-address-save' },
      );
    case 'public-choosing':
      return play(reached, { type: 'topics-public' });
    case 'public-saved':
      return play(reached, { type: 'topics-public' }, { type: 'topics-public-save' });
    case 'public-gone':
      return gone;
    case 'public-expired':
      return play(reached, { type: 'topics-public-expire' });
    case 'public-confirmed':
      return play(reached, { type: 'topics-confirm' });
  }
}
