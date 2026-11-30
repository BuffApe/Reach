/** Why the gate held someone back from a send (C-061 to C-063; cost is J6's, a send held whole). */
export type HeldReason = 'consent' | 'fatigue' | 'spam' | 'cost';
export const HELD_REASONS: readonly HeldReason[] = ['cost', 'consent', 'fatigue', 'spam'];

/** One day of a workspace's sending, in the page's zone. */
export interface SendingDay {
  /** `YYYY-MM-DD`. */
  day: string;
  sent: number;
  held: number;
  bounced: number;
  complained: number;
}

/**
 * Who paused it: Reach's staff, with why, or C-016's rule, on which count and with the numbers of
 * the send that tripped it (the rule keeps them as its reason). Only Reach's staff lift their own.
 */
export type SendingPause =
  | { by: 'staff'; who: string; at: string; reason: string }
  | { by: 'rule'; on: 'bounced' | 'complained'; at: string; n: number; sent: number };

/**
 * What a pause holds: the updates due (or waiting, once paused), the people they go to, and when
 * the first is due (or since when the oldest waited). Flows' marketing emails wait with them.
 */
export interface SendingDue {
  updates: number;
  people: number;
  at: string;
}

/** A workspace's last 7 days of sending: counts only, never an address or a message's words. */
export interface SendingRow {
  workspaceId: string;
  workspace: string;
  /** Its owner, by name: who a pause tells. */
  owner: string;
  sent: number;
  bounced: number;
  complained: number;
  held: Record<HeldReason, number>;
  days: readonly SendingDay[];
  pause?: SendingPause;
  due?: SendingDue;
}

/**
 * C-016's levels, which are Amazon SES's review levels: the rule pauses a workspace above 5 in 100
 * bounced or 1 in 1,000 marked as spam (the app's `PAUSE_AT`).
 */
export const LEVEL_IN = {
  bounced: { n: 5, per: 100 },
  complained: { n: 1, per: 1000 },
} as const;
export const LEVELS = {
  bounced: LEVEL_IN.bounced.n / LEVEL_IN.bounced.per,
  complained: LEVEL_IN.complained.n / LEVEL_IN.complained.per,
};
/** A workspace is near a level at half of it. */
export const NEAR = 0.5;
/** Under this many sent in the 7 days, a rate says nothing: one bounce on a small list isn't a signal. */
export const MIN_SENT = 100;

export type SendingState = 'paused-staff' | 'paused-rule' | 'over' | 'near' | 'ok' | 'few';

export const rateOf = (n: number, sent: number) => (sent > 0 ? n / sent : 0);

/** How close it is to a level: its worse rate as a share of that level (1 is at it). */
export const shareOf = (r: SendingRow) =>
  Math.max(
    rateOf(r.bounced, r.sent) / LEVELS.bounced,
    rateOf(r.complained, r.sent) / LEVELS.complained,
  );

/**
 * Over a level and still sending is a state: after a Resume, C-016's rule doesn't judge that send
 * again, and it never judges a flow's sends.
 */
export function stateOf(r: SendingRow): SendingState {
  if (r.pause) return r.pause.by === 'staff' ? 'paused-staff' : 'paused-rule';
  if (r.sent < MIN_SENT) return 'few';
  const share = shareOf(r);
  return share >= 1 ? 'over' : share >= NEAR ? 'near' : 'ok';
}

/** The level it is nearest, or over: the count whose rate is the larger share of its level. */
export const levelOf = (r: SendingRow): 'bounced' | 'complained' =>
  rateOf(r.bounced, r.sent) / LEVELS.bounced >= rateOf(r.complained, r.sent) / LEVELS.complained
    ? 'bounced'
    : 'complained';

const ORDER: Record<SendingState, number> = {
  'paused-staff': 0,
  'paused-rule': 1,
  over: 2,
  near: 3,
  ok: 4,
  few: 4,
};

/**
 * Worst first: paused by Reach, then by the rule, then over a level and still sending, then near
 * one (closest first), then by what was sent.
 */
export const rank = (rows: readonly SendingRow[]): SendingRow[] =>
  [...rows].sort((a, b) => {
    const [sa, sb] = [stateOf(a), stateOf(b)];
    if (ORDER[sa] !== ORDER[sb]) return ORDER[sa] - ORDER[sb];
    if (sa === 'near' || sa === 'over') return shareOf(b) - shareOf(a);
    return b.sent - a.sent;
  });

/** Every row's counts added up: Reach's own week, the account SES reviews. */
export const totalOf = (rows: readonly SendingRow[]) =>
  rows.reduce(
    (t, r) => ({
      sent: t.sent + r.sent,
      held: t.held + heldOf(r),
      bounced: t.bounced + r.bounced,
      complained: t.complained + r.complained,
    }),
    { sent: 0, held: 0, bounced: 0, complained: 0 },
  );

/** Everyone the gate held back, whatever the reason. */
export const heldOf = (r: Pick<SendingRow, 'held'>) =>
  HELD_REASONS.reduce((n, k) => n + r.held[k], 0);
