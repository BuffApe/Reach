import { type Ctx, callerAccountId, forbidden, handle, notFound } from '@buffcore/server';
import { may } from './rights.ts';
import {
  changeWaitlistVisit,
  getWaitlist,
  inviteWaitlist,
  joinWaitlist,
  openWaitlist,
  saveWaitlistReward,
  setWaitlist,
  turnOnWaitlistWelcome,
} from './waitlist-contract.ts';
import { changeVisit, listBySlug, readPublic, signUp } from './waitlist-public.ts';
import { waitlistOf } from './waitlist-store.ts';
import { turnOnWelcome, welcomeFlowOf } from './waitlist-welcome.ts';
import {
  letInWaitlist,
  readWorkspaceWaitlist,
  requireWaitlistOwner,
  rewardWaitlist,
  updateWaitlist,
} from './waitlist-workspace.ts';

function account(ctx: Ctx) {
  const id = callerAccountId(ctx);
  if (!id) throw forbidden();
  return id;
}

function write<T>(ctx: Ctx, run: (inner: Ctx) => Promise<T>) {
  return ctx.em.transactional((em) => run({ ...ctx, em }));
}

export const waitlistRoutes = [
  handle(getWaitlist, async (_req, ctx) => readWorkspaceWaitlist(ctx, account(ctx))),
  handle(setWaitlist, async ({ body }, ctx) => {
    const id = await may(ctx, 'flows.set_waitlist');
    await write(ctx, (inner) => updateWaitlist(inner, id, body));
    return { ok: true };
  }),
  handle(saveWaitlistReward, async ({ body }, ctx) => {
    const id = await may(ctx, 'flows.save_waitlist_reward');
    await requireWaitlistOwner(ctx, id);
    return write(ctx, (inner) => rewardWaitlist(inner, id, body.reward, body.version));
  }),
  handle(inviteWaitlist, async ({ body }, ctx) => {
    const id = await may(ctx, 'flows.invite_waitlist');
    await requireWaitlistOwner(ctx, id);
    await write(ctx, (inner) => letInWaitlist(inner, id, body.count, body.lineVersion));
    return { ok: true };
  }),
  handle(turnOnWaitlistWelcome, async (_req, ctx) => {
    const id = await may(ctx, 'flows.turn_on_waitlist_welcome');
    return write(ctx, async (inner) => {
      const list = await waitlistOf(inner, id);
      if (!list) throw notFound();
      return { flow: (await turnOnWelcome(inner, list)).id };
    });
  }),
  handle(openWaitlist, async ({ params, query }, ctx) => {
    const list = await listBySlug(ctx, params.slug);
    return { ...(await readPublic(ctx, list, query)), welcomes: await welcomes(ctx, list) };
  }),
  handle(joinWaitlist, async ({ params, body }, ctx) =>
    write({ ...ctx, actor: null }, async (inner) =>
      signUp(inner, await listBySlug(inner, params.slug, true), body),
    ),
  ),
  handle(changeWaitlistVisit, async ({ params, body }, ctx) =>
    write({ ...ctx, actor: null }, async (inner) => {
      const list = await listBySlug(inner, params.slug, true);
      const page = await changeVisit(inner, list, body.key, body.action);
      return { ...page, welcomes: await welcomes(inner, list) };
    }),
  ),
];

/** Whether her welcome is on (C-136): the page says so in what they agree to. */
const welcomes = async (ctx: Ctx, list: { accountId: string }) =>
  (await welcomeFlowOf(ctx, list.accountId))?.state === 'on';
