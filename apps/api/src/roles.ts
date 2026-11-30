import type { BoundRoute } from '@buffcore/server';
import * as channels from 'channels-extension/rights';
import * as contacts from 'contacts-extension/rights';
import * as conversations from 'conversations-extension/rights';
import * as flows from 'flows-extension/rights';
import * as knowledge from 'knowledge-extension/rights';
import * as reach from 'reach-extension/rights';
import * as topup from 'topup-extension/rights';
import { extensions } from './extensions.gen.ts';
import siteRead from './modules/site_read/manifest.ts';
import * as siteReadRights from './modules/site_read/rights.ts';

/**
 * What each role may do, as BuffCore's actions (C-125). The Owner holds every one. Each extension
 * names its own: what a Teammate may do besides reading, and what only the Owner may do. A route
 * declares the action it needs by asking for its own key, so an action in neither list is the
 * Owner's until someone gives it to a role here.
 *
 * - **Teammate:** reads everything; writes, replies and sends updates; cannot add money (the
 *   Owner-only actions below), change the AI dial, manage the team or change the plan.
 * - **Watcher:** reads, and adds a private note (C-114 builds notes properly); never replies, sends
 *   or spends.
 *
 * A member acting in a workspace that is not their first (C-126, BuffCore 0.8.24's `X-Account-Id`)
 * is held to the key of every route they call there, reads included, so the lists below also hold
 * each read route's key. They are worked out from the routes, so a read added later is a role's
 * with no edit here.
 */
const packages = [
  channels,
  contacts,
  conversations,
  flows,
  knowledge,
  reach,
  topup,
  siteReadRights,
];

/** The packages whose routes the roles guard; BuffCore's own routes have their own rules. */
const OURS = ['channels', 'contacts', 'conversations', 'flows', 'knowledge', 'reach', 'topup'];

/** A POST that only works something out and changes nothing: framing an email's words for a preview. */
export const READS_BY_POST: readonly string[] = ['flows.frame_email'];
/** An import's progress is read by whoever may import (C-007), so a Watcher is refused a GET. */
export const WRITERS_READ: readonly string[] = ['contacts.get_import'];

/** Every route a role is held to, with its action's key. */
export const guarded: { key: string; route: BoundRoute['route'] }[] = [
  ...extensions.filter((one) => OURS.includes(one.key)),
  siteRead,
].flatMap((one) =>
  (one.routes ?? [])
    // An operator's route (`roles`, C-128) is the console's, never a workspace member's: no role of a
    // workspace holds it, and a member's call to it is refused at the door.
    .filter(({ route }) => !route.roles?.length)
    .map(({ route }) => ({ key: `${one.key}.${route.name}`, route })),
);

const isPublic = (route: BoundRoute['route']) => route.access === 'public' || route.intake === true;

/** Every action only the Owner holds, for the tests that say so: money, and finding and forgetting a person. */
export const OWNER_ONLY: readonly string[] = packages.flatMap((one) => [...one.OWNER_ONLY]);

/** The keys of the routes that only read, which every member of a workspace may call (the Owner's reads aside). */
const READS = guarded
  .filter(
    ({ key, route }) =>
      !isPublic(route) &&
      !OWNER_ONLY.includes(key) &&
      ((route.method === 'GET' && !WRITERS_READ.includes(key)) || READS_BY_POST.includes(key)),
  )
  .map(({ key }) => key);

/** Every action a Teammate holds. */
export const TEAMMATE: readonly string[] = [
  ...packages.flatMap((one) => [...one.TEAMMATE]),
  ...READS,
];

/** Every action a Watcher holds: the reads, and what the conversations package gives besides. */
export const WATCHER: readonly string[] = [...conversations.WATCHER, ...READS];

export const accountRoles = { teammate: TEAMMATE, watcher: WATCHER };
