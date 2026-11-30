/**
 * Sending health in the console (C-130): each workspace's last 7 days, New York's days November 12
 * to 18, as counts only: what went, what the gate held and why, what bounced, what was marked as
 * spam, whether its sending is paused, by whom, when and why, and what a pause holds (the updates
 * due, and to how many people). Each record has an id, and so does each pause, as
 * `flows_send_pause` keeps it with C-130's columns (`sendPauses`). The sends are the ones the other
 * console screens already show: Kettle & Crumb's and Harbor Bikes' ledgers (C-128), Fernwood's and
 * Juniper's draws (C-129), Maya's sends so far, and each other workspace's last send in the list.
 * Never an address or a message's words. Made up; `ape prototype data` reads this.
 */
import { STAFF } from './console-money.ts';
import { many } from './console-workspaces.ts';
import { NOW } from './ledger.ts';
import { workspace } from './maya.ts';
import { sendsSoFar } from './sends.ts';

/** Why the gate held someone back from a send (C-061 to C-063, and J6 for cost). */
export type HeldReason = 'consent' | 'fatigue' | 'spam' | 'cost';

/** One New York day of a workspace's sending. */
export interface SendingDay {
  day: string;
  sent: number;
  held: number;
  bounced: number;
  complained: number;
}

/**
 * Who paused a workspace's sending: Reach's staff, with why, or C-016's rule, on which count and
 * with the numbers of the send that tripped it (C-016 keeps them as the pause's `reason`).
 */
export type SendingPause =
  | { by: 'staff'; who: string; at: string; reason: string }
  | { by: 'rule'; on: 'bounced' | 'complained'; at: string; n: number; sent: number };

/** What a pause holds: the updates due, the people they go to, and when the first is due. */
export interface SendingDue {
  updates: number;
  people: number;
  at: string;
}

export interface SendingRec {
  id: string;
  workspaceId: string;
  workspace: string;
  /** Its owner, by name: who a pause tells. */
  owner: string;
  sent: number;
  bounced: number;
  complained: number;
  held: Record<HeldReason, number>;
  days: SendingDay[];
  pause?: SendingPause;
  due?: SendingDue;
}

/** The 7 days, as the page names them, in the zone every time on it is in. */
export const WEEK = { from: '2026-11-12T05:00:00Z', to: NOW } as const;
export const ZONE = workspace.timeZone;

/** A moment's day in New York, as `YYYY-MM-DD`. */
const dayOf = (at: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(new Date(at));
const DAYS = Array.from({ length: 7 }, (_, i) => `2026-11-${12 + i}`);

/** One send: when, how many went, bounced and marked as spam. */
type Sent = readonly [at: string, sent: number, bounced: number, complained: number];
/** People the gate held back from one send, and why. */
type Held = readonly [at: string, reason: HeldReason, count: number];

function rec(
  name: string,
  sends: readonly Sent[],
  held: readonly Held[] = [],
  pause?: SendingPause,
  due?: SendingDue,
): SendingRec {
  const w = many.find((x) => x.name === name);
  if (!w) throw new Error(`No workspace ${name}`);
  const sum = (i: 1 | 2 | 3, on?: string) =>
    sends.filter((s) => !on || dayOf(s[0]) === on).reduce((n, s) => n + s[i], 0);
  const heldOn = (on: string) =>
    held.filter((h) => dayOf(h[0]) === on).reduce((n, h) => n + h[2], 0);
  const by = (r: HeldReason) => held.filter((h) => h[1] === r).reduce((n, h) => n + h[2], 0);
  return {
    id: `sending-${w.id}`,
    workspaceId: w.id,
    workspace: w.name,
    owner: w.owner.name,
    sent: sum(1),
    bounced: sum(2),
    complained: sum(3),
    held: { consent: by('consent'), fatigue: by('fatigue'), spam: by('spam'), cost: by('cost') },
    days: DAYS.map((day) => ({
      day,
      sent: sum(1, day),
      held: heldOn(day),
      bounced: sum(2, day),
      complained: sum(3, day),
    })),
    ...(pause ? { pause } : {}),
    ...(due ? { due } : {}),
  };
}

const lastSent = (name: string) => many.find((w) => w.name === name)?.lastSent ?? NOW;

/** Maya's sends this week, from her own app's: those who never agreed were held, none bounced yet. */
const lumenSends = sendsSoFar.filter((s) => s.at >= WEEK.from && s.at < WEEK.to);
const lumen = rec(
  workspace.name,
  lumenSends.map((s) => [s.at, s.to.length, 0, 0] as const),
  lumenSends
    .filter((s) => s.skipped.length > 0)
    .map((s) => [s.at, 'consent', s.skipped.length] as const),
);

/** Granite Studio's reason, as Rosa typed it. Neutral words: what she saw, what she asked. */
export const GRANITE_REASON =
  'Complaints rose on each of its last three sends. Asked Femi where the list came from before the next one.';

/** Every workspace that sent or was held in the 7 days. Quill Studio has sent nothing yet. */
export const sending: readonly SendingRec[] = [
  lumen,
  // Its ledger's two sends (C-128); some had had their three this week, some never agreed.
  rec(
    'Kettle & Crumb',
    [
      ['2026-11-14T08:00:00Z', 30_000, 236, 5],
      ['2026-11-18T07:55:00Z', 34_917, 284, 8],
    ],
    [
      ['2026-11-14T08:00:00Z', 'consent', 310],
      ['2026-11-18T07:55:00Z', 'fatigue', 1_240],
    ],
  ),
  // Its 325¢ draw on Nov 17 (C-129): one send, and complaints near the level. Its next update is
  // Thursday's, at 10 AM in New York.
  rec('Fernwood Yoga', [['2026-11-17T19:02:00Z', 27_083, 406, 19]], [], undefined, {
    updates: 1,
    people: 26_900,
    at: '2026-11-19T15:00:00Z',
  }),
  // Its ledger: two newsletters, then receipts and login codes; its next newsletter is held whole.
  rec(
    'Harbor Bikes',
    [
      ['2026-11-13T16:00:00Z', 30_000, 228, 3],
      ['2026-11-15T16:00:00Z', 9_000, 71, 1],
      ['2026-11-15T16:25:00Z', 702, 3, 0],
      ['2026-11-15T16:40:00Z', 215, 1, 0],
    ],
    [['2026-11-18T09:00:00Z', 'cost', 24_000]],
  ),
  // Its 150¢ draw on Nov 15 (C-129).
  rec('Juniper Coffee', [['2026-11-15T08:00:00Z', 12_500, 94, 2]]),
  // An old list: the bounce rule paused it as the bounces came back, on that send's own numbers.
  // Its next update was due that morning, and has waited since.
  rec(
    'Bluebird Supply',
    [[lastSent('Bluebird Supply'), 8_400, 605, 6]],
    [],
    { by: 'rule', on: 'bounced', at: '2026-11-14T00:52:00Z', n: 605, sent: 8_400 },
    { updates: 1, people: 8_100, at: '2026-11-14T15:00:00Z' },
  ),
  // Three sends in two days, complaints rising each time; the gate held those at the weekly limit.
  rec(
    'Granite Studio',
    [
      ['2026-11-12T15:00:00Z', 7_000, 41, 2],
      ['2026-11-13T02:00:00Z', 7_000, 44, 4],
      [lastSent('Granite Studio'), 7_000, 46, 6],
    ],
    [[lastSent('Granite Studio'), 'fatigue', 2_100]],
    { by: 'staff', who: STAFF, at: '2026-11-17T20:30:00Z', reason: GRANITE_REASON },
    { updates: 1, people: 6_800, at: '2026-11-18T14:00:00Z' },
  ),
  // The rest: each one's last send in the list, small and healthy.
  rec('Copper Bakery', [[lastSent('Copper Bakery'), 2_400, 14, 0]]),
  // A small list: three bounced of 64 is too few to judge.
  rec('Saltwater Books', [[lastSent('Saltwater Books'), 64, 3, 0]]),
  rec('Northside Clinic', [[lastSent('Northside Clinic'), 5_150, 31, 1]]),
  rec('Willow Bakery', [[lastSent('Willow Bakery'), 3_300, 22, 0]]),
  rec('Copper Coffee', [[lastSent('Copper Coffee'), 1_875, 9, 0]]),
  rec('Juniper Books', [[lastSent('Juniper Books'), 940, 6, 0]]),
];

/** A workspace's record by name. */
export const sendingOf = (name: string): SendingRec => {
  const r = sending.find((s) => s.workspace === name);
  if (!r) throw new Error(`No sending for ${name}`);
  return r;
};

/** Without its pause: the same week before anyone paused it. */
export const unpaused = ({ pause: _pause, ...r }: SendingRec): SendingRec => r;

/** Fernwood Yoga once Rosa paused it: the flow's last step. */
export const FERNWOOD_REASON =
  'Complaints near the level on its first send in a week. Asked Daniel how the list was gathered.';
export const fernwoodPaused: SendingRec = {
  ...sendingOf('Fernwood Yoga'),
  pause: { by: 'staff', who: STAFF, at: NOW, reason: FERNWOOD_REASON },
};

/** Why Rosa resumed Bluebird Supply after the bounce rule paused it. */
export const BLUEBIRD_REASON =
  'Elif removed the old list; only people who signed up this year are left.';

/**
 * Where a team's "Write to us" goes (decided 24 November 2026): Reach's support
 * address, a setting the host gives (`settings.reach.supportEmail`), never a string in a screen.
 * Home opens a mail to it; the pause dialog tells staff that's where the team will write.
 */
export const SUPPORT_EMAIL = 'support@buffape.com';

/**
 * Bluebird Supply once Rosa resumed it: its update went, and the week still counts 7.2% bounced.
 * The rule won't judge that send again, so it stays on the list, over the bounce level.
 */
export const bluebirdResumed: SendingRec = (({ due: _went, ...r }) => unpaused(r))(
  sendingOf('Bluebird Supply'),
);
export const sendingResumed = sending.map((r) =>
  r.id === bluebirdResumed.id ? bluebirdResumed : r,
);

/**
 * Every pause in these samples, as `flows_send_pause` keeps it. C-016's columns: when, and for the
 * rule's, the numbers it paused on (`reason`). C-130's own, named apart from them: who holds it
 * (`heldBy`, and so who can lift it), and for Reach's, the operator and their words (`staffReason`).
 */
export interface SendPauseRec {
  id: string;
  workspaceId: string;
  pausedAt: string;
  heldBy: 'rule' | 'reach';
  reason?: { sent: number; bounced?: number; complained?: number };
  operator?: string;
  staffReason?: string;
}
export const sendPauses: SendPauseRec[] = [...sending, fernwoodPaused].flatMap(
  (r): SendPauseRec[] => {
    const p = r.pause;
    if (!p) return [];
    const at = { id: `pause-${r.workspaceId}`, workspaceId: r.workspaceId, pausedAt: p.at };
    return p.by === 'rule'
      ? [{ ...at, heldBy: 'rule', reason: { sent: p.sent, [p.on]: p.n } }]
      : [{ ...at, heldBy: 'reach', operator: p.who, staffReason: p.reason }];
  },
);

/** Fernwood Yoga's people, as its own Home counts them: the founder's side of Rosa's pause. */
export const FERNWOOD_PEOPLE = 27_400;
