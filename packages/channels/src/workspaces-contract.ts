import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { PURPOSES } from './vocabulary.ts';

const CLOSED = 'Other packages ask through `useAction`; machines and the AI do not reach it';

/**
 * What the console's Workspaces list needs of channels (C-128), one row for each workspace that has
 * an address or a message: how many addresses of its own it has, and when it last sent and
 * received. Counts and times only, so it holds nothing sensitive and `reach` may ask for it.
 */
export const workspaceActivity = z.object({
  accountId: zId,
  /** Its own addresses: those on one of its domains, so the shared one is not counted. */
  lines: z.number().int(),
  lastSent: z.iso.datetime().nullable(),
  lastReceived: z.iso.datetime().nullable(),
});

export const listWorkspaceActivity = route({
  method: 'GET',
  path: '/v1/ext/channels/admin/activity',
  response: z.object({ items: z.array(workspaceActivity) }),
  roles: ['owner'],
  name: 'list_workspace_activity',
  description:
    "List, for every workspace that has an address or a message, how many addresses of its own it has and when it last sent and last received. For Reach's operators, to rank the console's workspaces by activity; it holds no address and no word of a message.",
  closedBecause: CLOSED,
});

/** One of a workspace's own addresses, as the console shows it. */
export const workspaceLine = z.object({
  id: zId,
  address: z.string(),
  /** A member's own address names them; any other is the whole team's. */
  owner: z.union([
    z.object({ kind: z.literal('team') }),
    z.object({ kind: z.literal('member'), name: z.string() }),
  ]),
  purpose: z.enum(PURPOSES),
  /** Ready once its domain is; until then it waits. */
  status: z.enum(['ready', 'waiting']),
});

/** A workspace's addresses for Reach's operators (C-128): contact data, so the read is audited. */
export const listWorkspaceLines = route({
  method: 'GET',
  path: '/v1/ext/channels/admin/workspaces/:accountId/lines',
  params: z.object({ accountId: zId }),
  response: z.object({
    lines: z.array(workspaceLine),
    /** The first of its domains still being checked, which its own addresses wait for. */
    waitingDomain: z.string().nullable(),
    /** When that domain was added, which is how long its addresses have waited; null with no waiting domain. */
    waitingSince: z.iso.datetime().nullable(),
    /** The shared address it sends from until it has addresses of its own; null when it has none. */
    shared: z.string().nullable(),
  }),
  roles: ['owner'],
  name: 'list_workspace_lines',
  description:
    "List one workspace's own email addresses with whose each is, what it is for and whether its domain is ready, and the shared address it sends from. For Reach's operators, to see why a workspace's mail did or did not go. Takes the workspace's ID; the read is audited as contact data.",
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});
