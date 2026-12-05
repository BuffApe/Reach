/**
 * A topic in words (C-074): kept apart from the topic screens, so props that only need its name
 * (a flow's audience, the scenes) don't bring the screens along.
 */
import type { Topic } from './data/topics.ts';
import type { Common } from './screen-common.ts';

/** A topic in words: a starter's name through `t()`, or the name she gave it. */
export const topicLabel = (x: Topic, c: Common) => x.name ?? c.t(`app.topics.name.${x.id}`);

/** A topic's name inside a sentence: lowercase, the way she would say it ("product updates"). */
export const topicInSentence = (x: Topic, c: Common) =>
  topicLabel(x, c).toLocaleLowerCase(c.locale);

/** The line a person reads about a topic: hers, or the default for a starter. */
export const topicAbout = (x: Topic, c: Common) =>
  x.about ?? (x.added ? '' : c.t(`app.topics.about.${x.id}`));
