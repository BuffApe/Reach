import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import type { getPerson } from 'contacts-extension/contract';
import type { ConsentGridProps } from '../../../../design/components/ConsentGrid.tsx';
import { type Standing, shortHeard } from './consent-words.ts';
import { topicLabel } from './topic-words.ts';

const KEY: Record<Standing, 'agreed' | 'notAgreed' | 'stopped' | 'unknown'> = {
  agreed: 'agreed',
  'not-agreed': 'notAgreed',
  stopped: 'stopped',
  unknown: 'unknown',
};

/** Push is not on yet, so no cell says anything about it. */
const CHANNELS = ['email', 'text'] as const;

/**
 * One person's consent by channel and topic (C-059): what they said about each topic on each channel,
 * with where it came from and when. A stop from everything, or a no to the channel, reads on every
 * topic; someone who has not answered says so and is never shown as agreed. None when `contacts` has
 * no topics to give. The ask on an unanswered cell opens that topic: the ask itself lives there.
 */
export function personGrid(
  t: T,
  locale: string,
  topics: RouteOutput<typeof getPerson>['topics'] | undefined,
): Pick<ConsentGridProps, 'channels' | 'rows' | 'askLabel'> | undefined {
  if (!topics || topics.length === 0) return undefined;
  return {
    channels: CHANNELS.map((channel) => ({ id: channel, label: t(`app.channel.${channel}`) })),
    rows: topics.map((topic) => ({
      topic: topic.key,
      label: topicLabel(t, topic),
      cells: topic.channels.map((cell) => ({
        channel: t(`app.channel.${cell.channel}`),
        state: KEY[cell.state],
        // A short word, so a cell keeps to one line ("No answer", "Stopped").
        label: t(`app.person.answer.${KEY[cell.state]}`),
        // Where, then when, in a cell's two short lines ("Your import · Nov 15").
        source: shortHeard(t, locale, cell),
      })),
    })),
    askLabel: t('app.topics.ask'),
  };
}
