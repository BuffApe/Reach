import { cursorQuery, route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { balanceEntry } from './balance-contract.ts';

const CLOSED = "Reach's operators' console only; machines and the AI do not reach it";

/** One workspace on Reach, as its staff see it (C-128). Money in cents; times are ISO. */
export const workspaceRow = z.object({
  id: zId,
  /** Its business's name; a workspace with none yet is "<owner>'s workspace". */
  name: z.string(),
  owner: z.object({ name: z.string(), email: z.string() }),
  /** Its own addresses; the shared one is not counted. */
  lines: z.number().int(),
  balanceCents: z.number().int(),
  joinedAt: z.iso.datetime(),
  lastSent: z.iso.datetime().optional(),
  lastReceived: z.iso.datetime().optional(),
});

/**
 * Every workspace on Reach for its staff. The order is the route's: newest activity first (the later
 * of its last send and last receive), then the ones with none, newest joined first. `q` finds a
 * workspace's name or its owner's email. The names and emails are contact data: the read is audited.
 */
export const listWorkspaces = route({
  method: 'GET',
  path: '/v1/ext/reach/admin/workspaces',
  query: cursorQuery.extend({ q: z.string().trim().max(200).optional() }),
  response: z.object({
    items: z.array(workspaceRow),
    nextCursor: z.string().nullable(),
    /** Every workspace on Reach, whatever the search. */
    total: z.number().int(),
    /** When the list was read, so "2 hours ago" counts from it. */
    readAt: z.iso.datetime(),
  }),
  roles: ['owner'],
  name: 'list_workspaces',
  description:
    "List every workspace on Reach with its business's name, its owner's name and email, how many addresses of its own it has, its balance and when it last sent and received, newest activity first, a page at a time with a cursor; q searches a name or an owner's email. For Reach's operators; the read is audited as contact data.",
  audit: 'sensitive-read',
  carries: ['contact', 'content'],
  closedBecause: CLOSED,
});

/** One workspace's balance for its staff: every entry, newest first, from the starter credit on. */
export const listWorkspaceBalance = route({
  method: 'GET',
  path: '/v1/ext/reach/admin/workspaces/:accountId/balance',
  params: z.object({ accountId: zId }),
  response: z.object({ entries: z.array(balanceEntry) }),
  roles: ['owner'],
  name: 'list_workspace_balance',
  description:
    "List one workspace's balance entries in cents, newest first: the starter credit, money added and what sends and reads cost. For Reach's operators, to see why a workspace can or cannot send. Takes the workspace's ID; only reads.",
  closedBecause: CLOSED,
});
