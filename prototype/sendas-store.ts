/**
 * The send-as slice of the prototype's store (C-113): who may send as whom from their own address
 * and until when, what went that way, who tried after it ended, how shared addresses sign, and the
 * own address each person invited is offered. Pure like the rest; its now is the page's.
 */
import {
  DEFAULT_UNTIL,
  type Grant,
  type SignAs,
  type Try,
  type UntilId,
  type Use,
  untilChoices,
} from './data/send-as.ts';

export interface SendAs {
  grants: readonly Grant[];
  uses: readonly Use[];
  tries: readonly Try[];
  /** The end she picked for the next yes (and the one in force); none after she took it back. */
  until: UntilId | null;
  /** How each shared address signs, by line id; one left out signs with the writer's name. */
  signs: Readonly<Record<string, SignAs>>;
  /** Own addresses turned off, by the invite's email; every other person invited is offered one. */
  noOwn: readonly string[];
  /** Whose phone the line page is on: the address's owner, or the teammate (Sam). */
  viewer: 'owner' | 'teammate';
  /** The teammate asked the owner for a new yes. */
  asked: boolean;
}

export const noSendAs: SendAs = {
  grants: [],
  uses: [],
  tries: [],
  until: DEFAULT_UNTIL,
  signs: {},
  noOwn: [],
  viewer: 'owner',
  asked: false,
};

export type SendAsAction =
  | { type: 'sendas-until'; line: string; until: UntilId }
  | { type: 'sendas-grant'; line: string; member: string; by: string }
  | { type: 'sendas-take-back'; line: string }
  | { type: 'sendas-send'; line: string; member: string; to: string; subject: string }
  | { type: 'sendas-sign'; line: string; sign: SignAs }
  | { type: 'sendas-own'; email: string; on: boolean }
  | { type: 'sendas-viewer'; viewer: SendAs['viewer'] }
  | { type: 'sendas-ask' };

/** When an end choice ends, or null for "until I turn it off". */
export const untilAt = (id: UntilId): string | null =>
  untilChoices.find((x) => x.id === id)?.at ?? null;

/** The yes in force on a line at `now`: not ended, and its time not come. */
export function activeGrant(s: SendAs, line: string, now: string): Grant | undefined {
  return s.grants.find(
    (g) => g.line === line && g.ended === null && (g.until === null || g.until > now),
  );
}

/** The latest yes on a line, in force or ended. */
export const lastGrant = (s: SendAs, line: string): Grant | undefined =>
  [...s.grants].reverse().find((g) => g.line === line);

/** Whether the person invited at `email` gets an address of their own on the team's domain. */
export const offered = (s: SendAs, email: string): boolean => !s.noOwn.includes(email);

/** Ends every yes in force on a line, or held by a member, as `how`. */
function endWhere(s: SendAs, hit: (g: Grant) => boolean, now: string, how: Grant['how']): SendAs {
  return {
    ...s,
    grants: s.grants.map((g) =>
      hit(g) && g.ended === null && (g.until === null || g.until > now)
        ? { ...g, ended: now, how }
        : g,
    ),
  };
}

/** Removing a member ends every yes they held (C-113, Data). */
export const endForMember = (s: SendAs, member: string, now: string): SendAs =>
  endWhere(s, (g) => g.member === member, now, 'removed');

function grant(s: SendAs, a: Extract<SendAsAction, { type: 'sendas-grant' }>, now: string): SendAs {
  // A yes needs an end she chose: after Take back, she picks one again first.
  if (activeGrant(s, a.line, now) || s.until === null) return s;
  const next: Grant = {
    id: `grant-${s.grants.length + 1}`,
    line: a.line,
    member: a.member,
    by: a.by,
    from: now,
    until: untilAt(s.until),
    ended: null,
    how: null,
  };
  return { ...s, grants: [...s.grants, next], asked: false };
}

/** A teammate sends as the owner: it goes under the yes in force, or nothing goes and it is kept. */
function send(s: SendAs, a: Extract<SendAsAction, { type: 'sendas-send' }>, now: string): SendAs {
  const g = activeGrant(s, a.line, now);
  if (!g || g.member !== a.member) {
    const tried: Try = { id: `try-${s.tries.length + 1}`, line: a.line, member: a.member, at: now };
    return { ...s, tries: [...s.tries, tried] };
  }
  const use: Use = {
    id: `use-${s.uses.length + 1}`,
    grant: g.id,
    member: a.member,
    to: a.to,
    subject: a.subject,
    at: now,
  };
  return { ...s, uses: [...s.uses, use] };
}

export function reduceSendAs(s: SendAs, a: SendAsAction, now: string): SendAs {
  switch (a.type) {
    case 'sendas-until': {
      // A yes in force takes the new end at once; otherwise it is the end of the next one.
      const live = activeGrant(s, a.line, now);
      const until = untilAt(a.until);
      return {
        ...s,
        until: a.until,
        grants: s.grants.map((g) => (g === live ? { ...g, until } : g)),
      };
    }
    case 'sendas-grant':
      return grant(s, a, now);
    case 'sendas-take-back':
      // The old end goes with it: the next yes starts from a choice she makes again.
      return { ...endWhere(s, (g) => g.line === a.line, now, 'taken'), until: null };
    case 'sendas-send':
      return send(s, a, now);
    case 'sendas-sign':
      return { ...s, signs: { ...s.signs, [a.line]: a.sign } };
    case 'sendas-own':
      return {
        ...s,
        noOwn: a.on ? s.noOwn.filter((x) => x !== a.email) : [...s.noOwn, a.email],
      };
    case 'sendas-viewer':
      return { ...s, viewer: a.viewer };
    case 'sendas-ask':
      return { ...s, asked: true };
  }
}
