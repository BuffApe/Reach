/**
 * One person's consent by channel and topic (C-059, C-064), on the store's page: by email, what
 * they said about each topic, their own choice on her page included; by text, what the channel
 * says. Each answer shows where it came from and when.
 */

import { oneLine } from '../apps/app/src/screens/consent-words.ts';
import type { ConsentGridProps } from '../design/components/ConsentGrid.tsx';
import { shortFrom } from './consent-short.ts';
import type { Channel, ConsentEntry, Person } from './data/people.ts';
import { type Topic, topicState } from './data/topics.ts';
import { dayAt } from './day-words.ts';
import type { Common } from './screen-common.ts';
import type { Page } from './store.ts';
import { answerNow, topicsNow } from './topics-now.ts';
import { entryNow, topicLabel } from './topics-screens.tsx';

/** Push is not on yet, so no cell says anything about it. */
const CHANNELS: readonly Channel[] = ['email', 'text'];
const KEY = {
  agreed: 'agreed',
  unknown: 'unknown',
  'not-agreed': 'notAgreed',
  stopped: 'stopped',
} as const;

/** One person's consent by channel and topic: they agreed to some topics and have not been asked about others. */
export function personGrid(
  person: Person,
  page: Page,
  c: Common,
): Pick<ConsentGridProps, 'channels' | 'rows' | 'askLabel'> {
  const { t, locale } = c;
  const cell = (channelEntry: ConsentEntry, topic: Topic, channel: Channel) => {
    // By email, what they said about the topic itself (their own choice counts); by text, the channel.
    const entry = channel === 'email' ? answerNow(person, page, topic.id) : channelEntry;
    const state = channel === 'email' ? entry.state : topicState(entry, topic, channel);
    // Where it came from only follows when the topic says what the channel did.
    const from = (state === entry.state || state === 'stopped') && entry.from && entry.at;
    return {
      channel: t(`app.channel.${channel}`),
      state: KEY[state],
      // A short word, then where it came from and when: one line each, the date cut first.
      label: t(`app.person.answer.${KEY[state]}`),
      source: from
        ? t('app.person.since', {
            from: shortFrom(entry.from ?? ''),
            date: oneLine(dayAt(locale, entry.at as string)),
          })
        : undefined,
    };
  };
  return {
    channels: CHANNELS.map((ch) => ({ id: ch, label: t(`app.channel.${ch}`) })),
    rows: topicsNow(page).map((x) => ({
      topic: x.id,
      label: topicLabel(x, c),
      cells: CHANNELS.map((ch) => cell(entryNow(person, page, ch), x, ch)),
    })),
    // No Ask: an ask can't send yet, so the build leaves it out (PEOPLE-02).
    askLabel: t('app.topics.ask'),
  };
}
