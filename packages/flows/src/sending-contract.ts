import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';

const CLOSED = "Reach's operators' console only; machines and the AI do not reach it";

const count = z.number().int().nonnegative();

/** A time zone's IANA name, which the database also knows: the days are counted in one named zone. */
export const zoneName = z
  .string()
  .max(64)
  .refine((zone) => {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: zone });
      return true;
    } catch {
      return false;
    }
  });

/**
 * What the gate held back for one workspace, what its pause says and what waits, for Reach's staff (C-130): counts and
 * times only, never a message's words or an address. A workspace the gate never held and nothing waits for isn't listed.
 */
export const sendingHolds = z.object({
  accountId: zId,
  /** How many sends the gate held back or skipped since `from`, by the check that did (cost is J6's: held whole). */
  held: z.object({ consent: count, fatigue: count, spam: count, cost: count }),
  /** The same by day, in the question's zone, newest last. */
  days: z.array(z.object({ day: z.string(), held: count })),
  /** Paused now: who holds it, since when, by whom, and why (the rule's numbers, or Reach's staff's own words). */
  pause: z
    .object({
      heldBy: z.enum(['rule', 'reach']),
      since: z.iso.datetime(),
      /** The Reach operator who paused it; none when only the rule did. */
      operatorId: zId.nullable(),
      /** Their words, for Reach's staff only; never shown to the team. */
      staffReason: z.string().nullable(),
      /** The numbers of the update that tripped the rule (C-016), kept as the rule's reason. */
      rule: z.object({ sent: count, bounced: count, complained: count }).nullable(),
    })
    .nullable(),
  /** What waits: updates with copies still to go, to how many people, and when the first is due. */
  waiting: z.object({ updates: count, people: count, at: z.iso.datetime() }).nullable(),
});

/**
 * What the gate held and who paused whom, for every workspace that has something to say (C-130). `reach` joins it to
 * the counts `channels` gives and the owners' names, and draws `/sending`.
 */
export const listSending = route({
  method: 'GET',
  path: '/v1/ext/flows/admin/sending',
  query: z.object({
    /** The first moment counted: the start of the first day, in `zone`. */
    from: z.iso.datetime(),
    zone: zoneName,
  }),
  response: z.object({ items: z.array(sendingHolds) }),
  roles: ['owner', 'support'],
  name: 'list_sending',
  description:
    "List, for every workspace the gate held something for, that has a pause or that has updates waiting: how many sends the gate held back since a time, by reason (consent, fatigue, spam signals, cost) and by day in a named time zone, whether its sending is paused now, by the rule or by Reach's team, since when, who paused it and why, and which updates wait and for how many people. Counts and times only, never a message's words or an address. For Reach's operators (the Owner and Support roles); only reads.",
  closedBecause: CLOSED,
});

/** Why Reach's staff paused or resumed a workspace: kept in the audit and on the pause, for Reach's staff only. */
const why = z.object({ reason: z.string().trim().min(1).max(500) });

/**
 * Reach's team pauses a workspace's sending (C-130): the same pause C-016 makes, held by Reach, so only an Owner in the
 * console lifts it. Over the rule's pause it takes the hold and leaves the rule's numbers as they were. Only the Owner
 * role, enforced here. The workspace's owner is told by a push; the audit keeps who, when and why.
 */
export const pauseWorkspaceSending = route({
  method: 'POST',
  path: '/v1/ext/flows/admin/workspaces/:accountId/sending/pause',
  params: z.object({ accountId: zId }),
  body: why,
  response: z.object({
    pausedAt: z.iso.datetime(),
    /** How many people were sent the push: the workspace's owner, unless they turned it off. */
    told: count,
  }),
  roles: ['owner'],
  name: 'pause_workspace_sending',
  action: { risk: 'high' },
  description:
    "Pause a workspace's sending as Reach's team, with the reason staff give: its updates and flows' marketing emails wait; texts, replies to one person, receipts and sign-in codes still go. The workspace's own team can't lift it (its resume answers 409); only an Owner here resumes it. Over the bounce rule's pause it makes the pause Reach's own and leaves the rule's numbers as they were. The owner is sent a push and the audit keeps who paused it, when and why. For Reach's Owner operators; answers 404 for a workspace that isn't there.",
  closedBecause: CLOSED,
});

/** Reach's Owner lifts a workspace's pause, whoever holds it, with a reason the audit keeps. */
export const resumeWorkspaceSending = route({
  method: 'POST',
  path: '/v1/ext/flows/admin/workspaces/:accountId/sending/resume',
  params: z.object({ accountId: zId }),
  body: why,
  response: z.object({ resumed: z.boolean() }),
  roles: ['owner'],
  name: 'resume_workspace_sending',
  action: { risk: 'low' },
  description:
    "Resume a workspace's sending after a pause, Reach's or the bounce rule's, with the reason staff give. What waited goes in order, the oldest due first; the addresses that bounced or marked an email as spam stay stopped, and the update whose numbers caused a rule's pause is not judged again. Nothing happens when sending is not paused. The audit keeps who resumed it, when and why. For Reach's Owner operators; answers 404 for a workspace that isn't there.",
  closedBecause: CLOSED,
});
