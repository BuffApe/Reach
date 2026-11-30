/**
 * Done, handed or snoozed, for every chosen conversation at once (C-020, C-021), and Undo puts them
 * all back. A teammate may hand over only what is his or nobody's (Q9).
 */
import { act, type ConvAct } from './inbox-acts.ts';
import { meOf, otherOf } from './inbox-model.ts';
import { type Inbox, type InboxToast, snap } from './inbox-store.ts';

export function many(b: Inbox, ids: readonly string[], what: ConvAct): Inbox {
  const me = meOf(b.as);
  if (ids.length === 0 || me === null) return { ...b, sheet: null };
  const after = ids.reduce((x, id) => act(x, id, what), b);
  // A teammate may hand over only what is his or nobody's (Q9): say so, and change nothing.
  if (after.toast?.kind === 'denied') return { ...after, selected: [], sheet: null };
  // What was already so (handed to the one who holds it) is not counted, nor said.
  const count = ids.filter(
    (id) => after.convs.find((x) => x.id === id) !== b.convs.find((x) => x.id === id),
  ).length;
  if (count === 0) return { ...after, selected: [], sheet: null };
  const toast: InboxToast =
    what.kind === 'snooze'
      ? { kind: 'snoozed', until: what.until, count }
      : what.kind === 'hand'
        ? { kind: 'handed', count, to: otherOf(me) }
        : { kind: 'done', count };
  return {
    ...after,
    selected: [],
    sheet: null,
    // A thread snoozed or done leaves the screen; the list stays.
    open: ids.includes(b.open ?? '') && what.kind !== 'hand' ? null : after.open,
    toast,
    undo: snap(b),
  };
}
