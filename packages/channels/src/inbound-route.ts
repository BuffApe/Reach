import type { Ctx } from '@buffcore/server';
import { domainOfAddress } from './domains.ts';
import { type Domain, DomainEntity, DomainRecordEntity, type Line, LineEntity } from './entity.ts';

/** Where mail to one address lands: on a line, or nowhere, in which case it is sent back (C-101). */
export type Landing = { line: Line } | { returned: Domain } | null;

/**
 * Where mail to an address lands. An address that is a line takes its mail, wherever it came to.
 * On a host Reach receives for (the domain, or the subdomain she picked, C-101) the address is
 * looked for among the lines of its domain: on a subdomain every line's address lands there
 * (`maya@help.her-domain` reaches `maya@her-domain`), since what a line sends still comes from the
 * main domain. An address nobody made lands in the team's shared address when "Catch everything
 * else" is on, and otherwise is returned to its sender. An address on no host of Reach's is none of
 * its business.
 */
export async function landingOf(ctx: Ctx, address: string): Promise<Landing> {
  const exact = await ctx.em.findOne(LineEntity, { kind: 'email', address });
  const host = domainOfAddress(address);
  const receives = await ctx.em.findOne(DomainRecordEntity, { purpose: 'receive', name: host });
  if (!receives) return exact ? { line: exact } : null;
  const domain = await ctx.em.findOneOrFail(DomainEntity, { id: receives.domainId });
  const own =
    exact ??
    (await ctx.em.findOne(LineEntity, {
      accountId: domain.accountId,
      kind: 'email',
      address: `${address.slice(0, address.lastIndexOf('@'))}@${domain.name}`,
    }));
  if (own && own.accountId === domain.accountId) return { line: own };
  const shared = domain.catchAll
    ? await ctx.em.findOne(
        LineEntity,
        {
          accountId: domain.accountId,
          kind: 'email',
          personal: false,
          address: { $like: `%@${domain.name}` },
        },
        { orderBy: { id: 'asc' } },
      )
    : null;
  return shared ? { line: shared } : { returned: domain };
}
