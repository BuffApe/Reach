import { accountMembers, findPeople, OWNER } from '@buffcore/modules/identity';
import type { Ctx } from '@buffcore/server';
import { type Line, ownLine } from './flow-line.ts';
import { want } from './flow-step.ts';
import { LayoutEntity, SignatureEntity } from './look-entity.ts';
import type { Frame } from './look-frame.ts';

/** An active sender the workspace owner may use, leaving private code and receive-only lines out. */
export async function welcomeLine(ctx: Ctx, accountId: string) {
  const listed = await want<{ items: (Line & { personal?: boolean; privateCodes?: boolean })[] }>(
    ctx,
    'channels.list_lines',
    { query: { limit: 100 } },
  );
  if ('missing' in listed) return listed;
  const owner = (await accountMembers(ctx.em, accountId)).find((member) => member.role === OWNER);
  const line = listed.done.items.find(
    (item) =>
      item.kind === 'email' &&
      item.status === 'active' &&
      item.capabilities !== 'receive_only' &&
      !item.privateCodes &&
      (!item.personal || item.ownerId === owner?.userId),
  );
  return { done: line?.id ?? null };
}

export async function welcomeLook(ctx: Ctx, accountId: string, lineId: string, frame: Frame) {
  const line = await ownLine(ctx, lineId);
  const domain = line.address?.split('@').at(-1)?.toLowerCase();
  const listed = await want<{ items: { id: string; name: string }[] }>(
    ctx,
    'channels.list_domains',
    { query: { limit: 100 } },
  );
  const domainId =
    'done' in listed ? listed.done.items.find((item) => item.name === domain)?.id : undefined;
  const layout = await ctx.em.findOne(LayoutEntity, { accountId, domainId: domainId ?? null });
  const style = layout?.style ?? 'plain';
  const address = line.address;
  if (frame.signature) return { frame, style, address };
  const owner = (await accountMembers(ctx.em, accountId)).find((member) => member.role === OWNER);
  if (!owner) return { frame, style, address };
  const saved = await ctx.em.findOne(SignatureEntity, {
    accountId,
    ownerKind: 'person',
    ownerId: owner.userId,
  });
  const signature = saved?.body ?? (await findPeople(ctx.em, [owner.userId]))[0]?.name ?? null;
  return {
    frame: { ...frame, signature },
    style,
    address,
  };
}
