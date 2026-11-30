/**
 * What the new email reads from her people and her addresses (C-111, C-113, C-116): who a name or
 * an address is, who asked us to stop, whom "To" suggests as she types, the addresses she can send
 * from, when a reminder or a later send can be, and which files can't go. One place, so the
 * composer, the store and the tests agree.
 */
import { type AddressId, addresses, type Mate } from './data/inbox.ts';
import type { Draft, DraftFile } from './data/inbox-drafts.ts';
import { FILE_LIMIT } from './data/inbox-mail.ts';
import type { Person } from './data/people.ts';
import { byName, everyone } from './data/roster.ts';
import { atHour } from './inbox-format.ts';

/** Something she typed that is an address, not a name. */
export const isAddress = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(s.trim());

/** The person a name or an address is, in her People. */
export const personOf = (who: string): Person | undefined =>
  byName(who) ?? everyone.find((p) => p.email === who.trim().toLowerCase());

/** How a recipient is kept: a person by name, else the address as typed. */
export const resolve = (who: string): string => personOf(who)?.name ?? who.trim().toLowerCase();

/** An address that is no one in her People yet: sending to it makes a person of kind New. */
export const isNew = (who: string): boolean => isAddress(who) && !personOf(who);

/** Everyone a draft goes to: To, Cc and Bcc. */
export const everyoneOn = (d: Draft): readonly string[] => [...d.to, ...d.cc, ...d.bcc];

/** The ones on a draft who asked us to stop emailing them: she is asked first (C-111). */
export const stopsIn = (d: Draft): string[] =>
  everyoneOn(d).filter((who) => personOf(who)?.consent.email.state === 'stopped');

export const tooBig = (f: DraftFile): boolean => f.bytes > FILE_LIMIT;

/** Send waits: nobody to send to, nothing written, or a file still going up or too big. */
export const ready = (d: Draft): boolean =>
  d.to.length > 0 && d.body.trim() !== '' && !d.files.some((f) => f.uploading || tooBig(f));

/** Whom "To" offers as she types: her people whose name or address starts that way, then the address. */
export function suggestions(typed: string, taken: readonly string[]): string[] {
  const q = typed.trim().toLowerCase();
  if (q.length < 2) return [];
  const starts = (s: string) =>
    s
      .toLowerCase()
      .split(/[\s.@]+/u)
      .some((w) => w.startsWith(q));
  const found = everyone
    .filter((p) => !taken.includes(p.name) && (starts(p.name) || p.email.startsWith(q)))
    .slice(0, 4)
    .map((p) => p.name);
  return isNew(q) && !taken.includes(q) ? [...found, q] : found;
}

/** Whose own address a line is (maya@ is Maya's); null for a shared one. */
export const ownerOf = (line: AddressId): Mate | null =>
  addresses.find((a) => a.id === line)?.owner ?? null;

/** Sent from a teammate's own address: as them, with their yes (C-113). */
export const asOf = (from: AddressId, me: Mate): Mate | undefined => {
  const owner = ownerOf(from);
  return owner && owner !== me ? owner : undefined;
};

/**
 * The owner's yes for `me` to send from `line` as them, while it is in force, with when it ends
 * (null: until they turn it off); none when there is no yes (C-113).
 */
export type MayAs = (line: AddressId, me: Mate) => { until: string | null } | undefined;
export const never: MayAs = () => undefined;

/** The addresses she can send from: her own, the shared ones, and a teammate's while his yes holds. */
export function fromChoices(me: Mate, mayAs: MayAs): AddressId[] {
  return addresses
    .filter((a) => a.owner === null || a.owner === me || mayAs(a.id, me) !== undefined)
    .sort((x, y) => Number(y.owner === me) - Number(x.owner === me))
    .map((a) => a.id);
}

/**
 * The address a reply goes from: the one the mail came to, when she may send from it (her own, a
 * shared one, or a teammate's while his yes holds). Null when it is a teammate's own address with
 * no yes in force: only its owner answers from it (C-113, J10).
 */
export const replyFrom = (to: AddressId, me: Mate, mayAs: MayAs): AddressId | null =>
  fromChoices(me, mayAs).includes(to) ? to : null;

/** "Remind me if no reply": in 1 day, 3 days or a week, each at 8 AM her time (C-116). */
export const remindTimes = (now: string): { id: '1d' | '3d' | 'week'; at: string }[] => [
  { id: '1d', at: atHour(now, 1, 8) },
  { id: '3d', at: atHour(now, 3, 8) },
  { id: 'week', at: atHour(now, 7, 8) },
];

/** "On a date": the days after those, each at 8 AM her time. */
export const remindDates = (now: string): string[] =>
  [4, 5, 6, 10, 11, 14].map((days) => atHour(now, days, 8));
