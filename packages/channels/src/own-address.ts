import { findPeople, memberContacts } from '@buffcore/modules/identity';
import type { Ctx } from '@buffcore/server';
import { DomainEntity, LineEntity, toLine } from './entity.ts';
import { createLine, refuse } from './lines.ts';
import { ownName } from './own-name.ts';

/**
 * The Owner gives a member an address of their own on the team's ready domain (C-113): their first
 * name before the @, theirs to send from. A member who has one already gets it back; with no domain
 * ready there is none to give yet.
 */
export async function giveAddressTo(ctx: Ctx, accountId: string, userId: string) {
  const who = (await memberContacts(ctx.em, accountId)).find((m) => m.userId === userId);
  if (!who) throw refuse('channels.errors.notMember');
  const have = await ctx.em.findOne(LineEntity, { accountId, ownerId: userId, personal: true });
  if (have) return toLine(have);
  const domain = await ctx.em.findOne(DomainEntity, { accountId, status: 'ready' });
  if (!domain) throw refuse('channels.errors.domainNotReady');
  const [person] = await findPeople(ctx.em, [userId]);
  return createLine(
    ctx,
    accountId,
    userId,
    {
      kind: 'email',
      address: `${ownName(person?.name, who.email)}@${domain.name}`,
      purpose: 'founder',
      privateCodes: false,
    },
    true,
  );
}
