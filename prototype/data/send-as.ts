/**
 * C-113's sample data: each person's own address, who may send as whom and until when, what was
 * sent that way, and how a shared address signs. Made up, never real. `ape prototype data` reads it.
 */

/** When a yes to send as someone ends: when she turns it off, or at a set time. */
export type UntilId = 'tonight' | 'tomorrow' | 'friday' | 'off';

/**
 * The ends she can pick, from the prototype's now (Wednesday, Nov 18, 2026, early morning in New
 * York): 6 PM today, 6 PM tomorrow, 6 PM Friday, or until she turns it off. Times are UTC.
 */
export const untilChoices: readonly { id: UntilId; at: string | null }[] = [
  { id: 'tonight', at: '2026-11-18T23:00:00Z' },
  { id: 'tomorrow', at: '2026-11-19T23:00:00Z' },
  { id: 'friday', at: '2026-11-20T23:00:00Z' },
  { id: 'off', at: null },
];

/** The end picked before she chooses: a set time, so it ends by itself. */
export const DEFAULT_UNTIL: UntilId = 'tomorrow';

/** How a yes ended: she took it back, its time came, or the teammate left the team. */
export type EndedHow = 'taken' | 'time' | 'removed';

/** One yes (`channels_send_as`): the line, the member allowed, who allowed it, from and until when. */
export interface Grant {
  id: string;
  /** The line's id: her own address. */
  line: string;
  /** The member allowed, by their id on the team. */
  member: string;
  /** Who said yes: the line's owner. */
  by: string;
  from: string;
  /** Null: until she turns it off. */
  until: string | null;
  ended: string | null;
  how: EndedHow | null;
}

/** An email a teammate sent as the owner, with the yes it went under. */
export interface Use {
  id: string;
  grant: string;
  member: string;
  /** Who it went to, and its subject: data, not words of the app. */
  to: string;
  subject: string;
  at: string;
}

/** A teammate tried to send as the owner with no yes in force: nothing went. */
export interface Try {
  id: string;
  line: string;
  member: string;
  at: string;
}

/** Sam's member id once he joins (the second on her team), and the face the desk draws for him. */
export const SAM_ID = 'member-2';
export const samHue = 205;

/** What Sam writes when he answers Maya's mail as her: a reply to a paying customer. */
export const samReply = { to: 'Marcus Bell', subject: 'Re: A yearly plan for my team' };

/**
 * Yesterday's yes, for the states after it: Maya let Sam send as her from 9 AM until 6 PM while she
 * was flying; he answered Marcus at 10:12 AM, and it ended by itself at 6 PM.
 */
export const pastGrant: Grant = {
  id: 'grant-1',
  line: 'maya',
  member: SAM_ID,
  by: 'maya',
  from: '2026-11-17T14:00:00Z',
  until: '2026-11-17T23:00:00Z',
  ended: '2026-11-17T23:00:00Z',
  how: 'time',
};

export const pastUse: Use = {
  id: 'use-1',
  grant: pastGrant.id,
  member: SAM_ID,
  ...samReply,
  at: '2026-11-17T15:12:00Z',
};

/** How a shared address signs a reply: with the name of whoever wrote it, or its own name. */
export type SignAs = 'person' | 'address';

/** The shared addresses' own names, for "the address's own name". */
export const addressNames: Readonly<Record<string, string>> = {
  hello: 'Lumen Notes',
  support: 'Lumen Notes Support',
};
