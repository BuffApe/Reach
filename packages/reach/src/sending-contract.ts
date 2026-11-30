import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';

const CLOSED = "Reach's operators' console only; machines and the AI do not reach it";

const count = z.number().int().nonnegative();

/** One day of a workspace's sending, in the page's one zone: counts only. */
const sendingDay = z.object({
  /** `YYYY-MM-DD`. */
  day: z.string(),
  sent: count,
  held: count,
  bounced: count,
  complained: count,
});

/**
 * Who paused it: Reach's staff, with who, when and their own words (for Reach's staff only), or C-016's rule, on which
 * count and with the numbers of the send that tripped it. Only Reach's staff lift their own.
 */
const sendingPause = z.discriminatedUnion('by', [
  z.object({ by: z.literal('staff'), who: z.string(), at: z.iso.datetime(), reason: z.string() }),
  z.object({
    by: z.literal('rule'),
    on: z.enum(['bounced', 'complained']),
    at: z.iso.datetime(),
    n: count,
    sent: count,
  }),
]);

/** What a pause holds, or what waits: the updates due, the people they go to, and when the first is due. */
const sendingDue = z.object({ updates: count, people: count, at: z.iso.datetime() });

/** A workspace's last 7 days of sending, as the console draws it (C-130): counts only, never an address or a message's words. */
export const sendingRow = z.object({
  workspaceId: zId,
  workspace: z.string(),
  /** Its owner, by name: who a pause tells. */
  owner: z.string(),
  sent: count,
  bounced: count,
  complained: count,
  /** Held by the gate, by reason (C-061 to C-063; cost is a send held whole). */
  held: z.object({ consent: count, fatigue: count, spam: count, cost: count }),
  days: z.array(sendingDay),
  pause: sendingPause.optional(),
  due: sendingDue.optional(),
});

/**
 * Which workspace is hurting Reach's sending, before Amazon SES reviews the whole account (C-130): every workspace that
 * sent, was held or is paused in the last 7 days, or one workspace's own row (`accountId`), joined from what `channels`
 * counted and what `flows` held, paused and waits for. The days are in one named zone, so the totals and the days agree
 * on what a day is. The owners' names are contact data: the read is audited.
 */
export const listSending = route({
  method: 'GET',
  path: '/v1/ext/reach/admin/sending',
  query: z.object({ accountId: zId.optional() }),
  response: z.object({
    rows: z.array(sendingRow),
    /** The 7 days: their first moment and the moment after the last. */
    range: z.object({ from: z.iso.datetime(), to: z.iso.datetime() }),
    /** The one zone every day is in. */
    timeZone: z.string(),
    /** Where a workspace writes to Reach's team (a setting), which a pause tells it. */
    supportEmail: z.string(),
    readAt: z.iso.datetime(),
  }),
  roles: ['owner', 'support'],
  name: 'list_sending',
  description:
    "List every workspace that sent, was held by the gate or is paused in the last 7 days (or one workspace's own row, with its ID): how many emails it sent, bounced and were marked as spam, what the gate held by reason, its days in one named time zone, whether its sending is paused (by Reach's team with who, when and why, or by the bounce rule with the numbers) and what waits for it, with its owner's name. Counts and times only, never an address or a message's words. For Reach's operators (the Owner and Support roles); the read is audited as contact data.",
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

const why = z.object({ reason: z.string().trim().min(1).max(500) });

/** Reach's Owner pauses a workspace's sending, with a reason. Asks `flows`, which holds the pause. */
export const pauseSending = route({
  method: 'POST',
  path: '/v1/ext/reach/admin/workspaces/:accountId/sending/pause',
  params: z.object({ accountId: zId }),
  body: why,
  response: z.object({ pausedAt: z.iso.datetime(), told: count }),
  roles: ['owner'],
  name: 'pause_sending',
  description:
    "Pause a workspace's sending as Reach's team, with the reason staff give: its updates and flows' marketing emails wait; texts, replies to one person, receipts and sign-in codes still go. Its own team can't lift it; only an Owner here resumes it. Over the bounce rule's pause it makes the pause Reach's own. The workspace's owner is sent a push, and the audit keeps who, when and why. Only the Owner role, enforced here. Answers 404 for a workspace that isn't there.",
  closedBecause: CLOSED,
});

/** Reach's Owner resumes a workspace's sending, whoever holds the pause, with a reason. */
export const resumeSending = route({
  method: 'POST',
  path: '/v1/ext/reach/admin/workspaces/:accountId/sending/resume',
  params: z.object({ accountId: zId }),
  body: why,
  response: z.object({ resumed: z.boolean() }),
  roles: ['owner'],
  name: 'resume_sending',
  description:
    "Resume a workspace's sending after a pause, Reach's or the bounce rule's, with the reason staff give. What waited goes in order, the oldest due first; the addresses that bounced or marked an email as spam stay stopped. Nothing happens when sending is not paused. The audit keeps who resumed it, when and why. Only the Owner role, enforced here. Answers 404 for a workspace that isn't there.",
  closedBecause: CLOSED,
});
