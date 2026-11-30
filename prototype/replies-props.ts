/**
 * An update's replies on its results (C-023): as many as the results count, in the order they came,
 * each with its kind and who wrote it, from her list.
 */
import { formatDateTime } from '@buffcore/i18n';
import type { ResultsReply } from '../apps/app/src/screens/ResultsReplies.tsx';
import { workspace } from './data/maya.ts';
import { hueFor } from './data/people.ts';
import { replies } from './data/replies.ts';
import { everyone } from './data/roster.ts';
import type { Common } from './screen-common.ts';

export function repliesOf(count: number, c: Common): ResultsReply[] {
  return replies.slice(0, count).map((r) => {
    const name = everyone.find((p) => p.id === r.person)?.name ?? '';
    return {
      id: r.id,
      name,
      hue: hueFor(name),
      kind: r.kind,
      words: r.words,
      time: formatDateTime(c.locale, r.at, workspace.timeZone),
    };
  });
}
