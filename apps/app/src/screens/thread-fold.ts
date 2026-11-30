/**
 * What a thread shows before she asks for the rest (INBOX-01). A phone can't open at the end of
 * its page (BuffCore's AppFrame has no scroll position), so it shows the newest group of emails and
 * what came after it (a note, a line like "You picked this up"), and folds everything older behind
 * "Show 3 earlier emails": the newest mail is on the first screen. A computer shows its last four
 * emails once there are more than six. The fold counts emails only.
 */
import type { ThreadEntry } from './inbox-types.ts';

/** A long thread on a computer shows its last few emails, the older ones a tap away. */
export const SHOWN = 4;

/** Two emails of one group, as a phone's bubbles draw it: one after the other, the same sender, the same day. */
const together = (a: ThreadEntry | undefined, b: ThreadEntry | undefined): boolean =>
  a?.kind === 'message' &&
  b?.kind === 'message' &&
  a.from === b.from &&
  a.who.name === b.who.name &&
  a.day === b.day;

/** Where the newest group of emails starts. */
function newestGroup(entries: readonly ThreadEntry[], at: readonly number[]): number {
  let start = at.at(-1) ?? 0;
  while (start > 0 && together(entries[start - 1], entries[start])) start -= 1;
  return start;
}

export interface Folded {
  entries: ThreadEntry[];
  /** How many emails wait behind "Show earlier"; left out when all show. */
  earlier?: number;
}

/** Where the shown part starts: a phone's newest group, or a computer's last four of a long thread. */
function cutOf(entries: readonly ThreadEntry[], at: readonly number[], phone: boolean): number {
  if (phone) return newestGroup(entries, at);
  return at.length > SHOWN + 2 ? (at[at.length - SHOWN] as number) : 0;
}

/** The entries a thread shows, and how many emails it folds: none once she has opened them (`whole`). */
export function foldOf(
  entries: readonly ThreadEntry[],
  { phone, whole }: { phone: boolean; whole: boolean },
): Folded {
  const at = entries.flatMap((e, i) => (e.kind === 'message' ? [i] : []));
  const cut = whole ? 0 : cutOf(entries, at, phone);
  const earlier = at.filter((i) => i < cut).length;
  return earlier > 0 ? { entries: entries.slice(cut), earlier } : { entries: [...entries] };
}
