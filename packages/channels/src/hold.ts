import { findPeople } from '@buffcore/modules/identity';
import type { Ctx } from '@buffcore/server';
import { domainOfAddress } from './domains.ts';
import { DomainEntity, type Line } from './entity.ts';
import { refuse } from './lines.ts';

/**
 * Q7, for each line: until the domain an email line is on is ready, mail goes only to the line's
 * owner's own address, and replies come back to it. Answers that address, normalized, or null when
 * nothing limits the line (another kind of line, or its domain is ready). A line whose owner's
 * address cannot be found is limited to an address nobody has: nothing goes out on it.
 */
export async function limitedTo(ctx: Ctx, accountId: string, line: Line): Promise<string | null> {
  if (line.kind !== 'email') return null;
  const domain = await ctx.em.findOne(DomainEntity, {
    accountId,
    name: domainOfAddress(line.address),
  });
  if (domain?.status === 'ready') return null;
  if (domain?.lastReadyAt) throw refuse('channels.errors.domainHeld');
  const [owner] = line.ownerId ? await findPeople(ctx.em, [line.ownerId]) : [];
  return owner?.email.trim().toLowerCase() ?? '';
}
