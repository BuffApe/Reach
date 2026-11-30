// How the timeline's items become rows: on a phone, bubbles in groups with the time between them;
// on a computer, the last message open and the older ones folded.
import type { TimelineItem } from './types.ts';

export type Row =
  | { kind: 'stamp'; id: string; label: string }
  | { kind: 'item'; item: TimelineItem; last: boolean; open: boolean };

/** The same sender, writing the same way, on the same day: two bubbles of one group. */
function together(a: TimelineItem | undefined, b: TimelineItem | undefined): boolean {
  return (
    a?.kind === 'message' &&
    b?.kind === 'message' &&
    a.direction === b.direction &&
    a.who?.name === b.who?.name &&
    a.day === b.day
  );
}

/** Bubbles in groups: the time sits before each group, the face beside its last bubble. */
export function chatRows(items: readonly TimelineItem[]): Row[] {
  return items.flatMap((item, i): Row[] => {
    if (item.kind !== 'message') return [{ kind: 'item', item, last: true, open: true }];
    const row: Row = { kind: 'item', item, last: !together(item, items[i + 1]), open: true };
    if (together(items[i - 1], item)) return [row];
    return [{ kind: 'stamp', id: `${item.id}-time`, label: item.time }, row];
  });
}

/** Mail blocks: the newest message open (and any marked open), every older one folded to a line. */
export function mailRows(items: readonly TimelineItem[]): Row[] {
  const newest = items.findLastIndex((item) => item.kind === 'message');
  return items.map((item, i) => ({
    kind: 'item',
    item,
    last: true,
    open: item.kind !== 'message' || i === newest || Boolean(item.open),
  }));
}
