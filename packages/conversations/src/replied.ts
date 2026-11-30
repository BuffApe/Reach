import type { Caller } from './roles.ts';
import { REPLYING_MINUTES } from './vocabulary.ts';

/** What a timeline line says about who wrote it and when. */
interface Line {
  kind: string;
  direction: string;
  authorId: string | null;
  at: string;
}

/**
 * The teammate who replied a moment ago, when theirs is the last email in the timeline: a second
 * reply asks first, "Sam replied 1 minute ago. Send yours too?" (C-114). Mail from the other party
 * after it, the caller's own reply and a reply older than ten minutes ask nothing. The timeline is
 * oldest first.
 */
export function repliedLately(timeline: readonly Line[], caller: Caller, now = Date.now()) {
  const last = timeline.findLast((line) => line.kind === 'message');
  if (last?.direction !== 'out' || !last.authorId || last.authorId === caller.userId) {
    return null;
  }
  if (now - Date.parse(last.at) > REPLYING_MINUTES * 60_000) return null;
  return { memberId: last.authorId, at: last.at };
}
