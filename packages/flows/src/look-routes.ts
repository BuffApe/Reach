import { AppError, type Ctx, callerAccountId, forbidden, handle } from '@buffcore/server';
import { refuseForeignLine } from './flow-line.ts';
import { want } from './flow-step.ts';
import { frameEmail, getLook, saveLayout, saveSignature } from './look-contract.ts';
import { LayoutEntity, SignatureEntity } from './look-entity.ts';
import { frameFor, frameText } from './look-frame.ts';
import { readLook, refuseOthers, SHARED } from './look-views.ts';
import { LOOK_PAGE } from './look-vocabulary.ts';
import { may } from './rights.ts';

const account = (ctx: Ctx) => {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  return accountId;
};

/**
 * A domain she names for a layout must be one of this workspace's own, asked of `channels` by key (first page of
 * its domains): another workspace's domain ID, or any ID where `channels` is not there, is refused (400) and
 * nothing is stored, so a layout never holds an ID from anywhere else.
 */
async function refuseForeignDomain(ctx: Ctx, domainId: string): Promise<void> {
  const listed = await want<{ items: { id: string }[] }>(ctx, 'channels.list_domains', {
    query: { limit: LOOK_PAGE },
  });
  if ('missing' in listed || !listed.done.items.some((one) => one.id === domainId)) {
    throw new AppError({
      code: 'bad_request',
      status: 400,
      messageKey: 'flows.errors.notYourDomain',
    });
  }
}

export const lookRoutes = [
  handle(getLook, async (_req, ctx) => readLook(ctx, account(ctx))),

  handle(saveLayout, async ({ body }, ctx) => {
    const accountId = await may(ctx, 'flows.save_layout');
    const { domainId, ...own } = body;
    // Before anything is stored: a domain that is not one of this workspace's stores nothing.
    if (domainId) await refuseForeignDomain(ctx, domainId);
    if (own.logoFrom === 'file' && !own.logoFile) {
      throw new AppError({
        code: 'bad_request',
        status: 400,
        messageKey: 'flows.errors.logoFileMissing',
      });
    }
    const found = await ctx.em.findOne(LayoutEntity, { accountId, domainId });
    const values = { ...own, domainId, updatedAt: new Date() };
    if (found) ctx.em.assign(found, values);
    else ctx.em.create(LayoutEntity, { accountId, ...values });
    await ctx.em.flush();
    const { layouts } = await readLook(ctx, accountId);
    return layouts.find((one) => one.id === (domainId ?? SHARED)) as (typeof layouts)[number];
  }),

  handle(saveSignature, async ({ body }, ctx) => {
    const accountId = await may(ctx, 'flows.save_signature');
    if (body.kind === 'person') refuseOthers(ctx, body.ownerId);
    else await refuseForeignLine(ctx, body.ownerId);
    const where = { accountId, ownerKind: body.kind, ownerId: body.ownerId };
    const found = await ctx.em.findOne(SignatureEntity, where);
    if (found) ctx.em.assign(found, { body: body.body, updatedAt: new Date() });
    else ctx.em.create(SignatureEntity, { ...where, body: body.body, updatedAt: new Date() });
    await ctx.em.flush();
    const { signatures } = await readLook(ctx, accountId);
    return signatures.find((one) => one.id === body.ownerId) as (typeof signatures)[number];
  }),

  handle(frameEmail, async ({ body }, ctx) => {
    const accountId = account(ctx);
    const frame = await frameFor(ctx, accountId, body.lineId);
    return { body: frameText(body.body, frame, body.footer) };
  }),
];
