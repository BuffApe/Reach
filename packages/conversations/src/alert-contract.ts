import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { ALERT_KINDS } from './alert-vocabulary.ts';

const choice = z.object({ id: z.enum(ALERT_KINDS), on: z.boolean() });

/**
 * What buzzes the caller's phone: each kind on or off, and `none` when they turned every alert off at
 * once (the kinds then keep what each one says, for when they turn alerts back on).
 */
export const alertSettings = z.object({ kinds: z.array(choice), none: z.boolean() });

const CLOSED = 'People and other packages use it; machines and the AI cannot call it';

export const getAlertSettings = route({
  method: 'GET',
  path: '/v1/ext/conversations/alert-settings',
  response: alertSettings,
  name: 'get_alert_settings',
  description:
    "Read which alerts buzz the signed-in member's own phone: each kind (mail to their own address, a mention, a reminder, a handover, a sending pause, a milestone) on or off, and whether they turned them all off. Everyone has their own, a watcher too. Use it to fill the Alerts screen.",
  closedBecause: CLOSED,
});

export const setAlertSettings = route({
  method: 'PUT',
  path: '/v1/ext/conversations/alert-settings',
  body: z.object({
    /** Every alert off (true) or back on (false) at once; the kinds keep their own choice. */
    none: z.boolean().optional(),
    /** The kinds to change; a kind left out stays as it is. */
    kinds: z.array(choice).max(ALERT_KINDS.length).optional(),
  }),
  response: alertSettings,
  name: 'set_alert_settings',
  action: { risk: 'low' },
  description:
    "Change which alerts buzz the signed-in member's own phone: turn one kind on or off, or all of them at once; only what is sent changes. Everyone changes their own, a watcher too, and never another member's. Use it when someone flips a switch on the Alerts screen.",
  closedBecause: CLOSED,
});

export const alert = route({
  method: 'POST',
  path: '/v1/ext/conversations/alert',
  body: z.object({
    /** The owner's own few words, as a flow's alert step says them. A lock screen shows a push, so they are never in it. */
    text: z.string().trim().max(300).optional(),
    /** One alert, once: the same reference again buzzes nobody. */
    ref: z.string().trim().min(1).max(200),
    /** Who it is about: the push opens them in People. */
    personId: zId.optional(),
    /** What kind of alert it is, for each member's own choice; a milestone unless said. */
    kind: z.enum(ALERT_KINDS).default('milestone'),
    /** One member to buzz; the whole team (owner and teammates, never a watcher) unless said. */
    memberId: zId.optional(),
  }),
  response: z.object({ ok: z.literal(true), told: z.number().int().min(0) }),
  name: 'alert',
  action: { risk: 'low' },
  // A flow her product starts tells the team (C-135).
  flow: true,
  description:
    "Buzz the team's phones because something needs them: a push that says only that, never the words of a message. Each member's own settings decide who it reaches (a kind they turned off, all alerts off, quiet hours); the same reference twice buzzes nobody the second time. Use it from a flow's alert step, or when a mention, a reminder or a sending pause comes due.",
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

/**
 * Reach's team paused a workspace's sending (C-130): its owner is told by a push of C-024's `paused` kind, in Reach's
 * words, "Reach's team paused your sending. Open Reach to write to us." A staff call about one workspace, which
 * `flows` makes when an Owner pauses it; it is for Reach's operators and never for a workspace's own member.
 */
export const alertPausedByReach = route({
  method: 'POST',
  path: '/v1/ext/conversations/admin/alert-paused-by-reach',
  body: z.object({
    accountId: zId,
    /** One alert, once: the same reference again buzzes nobody. */
    ref: z.string().trim().min(1).max(200),
  }),
  response: z.object({ ok: z.literal(true), told: z.number().int().min(0) }),
  roles: ['owner'],
  name: 'alert_paused_by_reach',
  action: { risk: 'low' },
  description:
    "Tell a workspace's owner by push that Reach's team paused its sending, and that they can write to Reach from the app. The push says only that, never why (the staff's words are for Reach's staff) and never a name. The owner's own settings decide (the sending-pause alert off, all alerts off, quiet hours); the same reference twice buzzes nobody the second time. For Reach's Owner operators, asked by `flows` when it pauses a workspace; answers how many were told.",
  closedBecause: 'Reach’s operators and `flows` use it; machines and the AI cannot call it',
});
