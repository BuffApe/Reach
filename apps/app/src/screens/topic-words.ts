import type { T } from '@buffcore/i18n';

/** What `contacts` says about a topic's words: hers, or none on a starter she has not renamed. */
export interface TopicWords {
  key: string;
  name: string | null;
  starter: boolean;
}

/** A topic in words: the name she gave it, or a starter's own name through `t()`. */
export const topicLabel = (t: T, topic: TopicWords): string =>
  topic.name ?? t(`app.topics.name.${topic.key}`);

/** A topic's name inside a sentence: lower case, the way she would say it ("product updates"). */
export const topicInSentence = (t: T, locale: string, topic: TopicWords): string =>
  topicLabel(t, topic).toLocaleLowerCase(locale);
