import type { Ctx } from '@buffcore/server';
import { domainOfAddress } from './domains.ts';
import { DomainEntity, DomainRecordEntity, type Message, MessageEntity } from './entity.ts';
import { localOf } from './split-route.ts';

/**
 * Keeping a provider for some inboxes (C-117), what mail coming in and a report on a send say about
 * it. They live apart from the steps so the places that take mail can ask without a cycle.
 */

/**
 * Whether an address is one she keeps at the provider. Mail for it never comes here by the route, so
 * if some arrives all the same (a pattern that names too much) Reach does not claim it: the provider
 * keeps answering for it.
 */
export async function isKept(ctx: Ctx, address: string): Promise<boolean> {
  const domain = await ctx.em.findOne(DomainEntity, { name: domainOfAddress(address) });
  if (!domain) return false;
  const kept = await ctx.em.count(DomainRecordEntity, {
    domainId: domain.id,
    purpose: 'kept',
    name: `${localOf(address)}@`,
  });
  return kept > 0;
}

/**
 * Whether a mail is a route's test mail, and so goes no further: the address nobody has that a route
 * names is no line, and nothing is sent back for it. A test mail Reach sent that came through the
 * route (not called spam or a virus) is marked arrived: only the route can have brought it.
 */
export async function caughtTest(
  ctx: Ctx,
  address: string,
  checks?: { spam?: boolean; virus?: boolean } | undefined,
): Promise<boolean> {
  const route = await ctx.em.findOne(DomainRecordEntity, { purpose: 'route', test: address });
  if (!route) return false;
  if (route.sent && !checks?.spam && !checks?.virus && route.found !== 'arrived') {
    route.found = 'arrived';
    await ctx.em.flush();
  }
  return true;
}

/**
 * A report that the latest test mail to a route's test address was sent back: the provider has no
 * such address, so its route is not saved (or the domain is still Authoritative). A late report on an
 * older test mail says nothing about the one that is out.
 */
export async function noteReturned(ctx: Ctx, message: Message): Promise<void> {
  if (message.status !== 'bounced' || message.direction !== 'out') return;
  const route = await ctx.em.findOne(DomainRecordEntity, {
    accountId: message.accountId,
    purpose: 'route',
    test: message.peer,
  });
  if (!route || route.freed || route.found === 'arrived') return;
  const latest = await ctx.em.findOne(
    MessageEntity,
    { accountId: message.accountId, direction: 'out', peer: message.peer },
    { orderBy: { createdAt: 'desc', id: 'desc' } },
  );
  if (latest?.id === message.id) route.found = 'returned';
}
