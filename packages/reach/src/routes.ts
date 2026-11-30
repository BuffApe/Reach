import { type Ctx, callerAccountId, forbidden, handle, notFound } from '@buffcore/server';
import { z } from 'zod';
import { balanceRoutes } from './balance-routes.ts';
import {
  draftFirstEmail,
  editSite,
  getFirstEmail,
  getSite,
  moveSite,
  readSite,
  saveAnswers,
  sendFirstEmail,
  setupNext,
} from './contract.ts';
import { toSiteProfile } from './entity.ts';
import {
  asFirstEmail,
  draftFor,
  firstEmailOf,
  ownAddress,
  sendToSelf,
  supportOf,
} from './first-email.ts';
import { moveSiteToKnowledge } from './knows.ts';
import { listTopups } from './money-contract.ts';
import { pageOfTopups } from './money-list.ts';
import { providerRows } from './providers.ts';
import { getProviders } from './providers-contract.ts';
import { refundTopup as refund } from './refund.ts';
import { refundTopup } from './refund-contract.ts';
import { may } from './rights.ts';
import { askFlows, sendingOf } from './sending.ts';
import { listSending, pauseSending, resumeSending } from './sending-contract.ts';
import { setupFor } from './setup.ts';
import { forgetDraft, profileOf, saveProfile, understand } from './site.ts';
import { getSupport } from './support-contract.ts';
import { entriesOfWorkspace, pageOfWorkspaces } from './workspaces.ts';
import { listWorkspaceBalance, listWorkspaces } from './workspaces-contract.ts';

/** What `flows` answers to Reach's pause and resume. */
const paused = z.object({ pausedAt: z.string(), told: z.number().int().nonnegative() });
const resumed = z.object({ resumed: z.boolean() });

const account = (ctx: Ctx) => {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  return accountId;
};

export const routes = [
  handle(getSite, async (_req, ctx) => {
    const row = await profileOf(ctx, account(ctx));
    return { profile: row ? toSiteProfile(row) : null };
  }),

  handle(readSite, async ({ body }, ctx) => {
    const accountId = await may(ctx, 'reach.read_site');
    const understood = await understand(ctx, body.text);
    if (!understood) return { status: 'unreadable' as const };
    const profile = await saveProfile(
      ctx,
      accountId,
      { ...understood.reading, source: 'website' },
      understood.costCents,
    );
    return { status: 'read' as const, profile };
  }),

  handle(saveAnswers, async ({ body }, ctx) => {
    const accountId = await may(ctx, 'reach.save_answers');
    // No AI and no charge: her answers are the profile. The name is the one she typed, hers to fix
    // on the card.
    const profile = await saveProfile(
      ctx,
      accountId,
      {
        businessName: body.name,
        line: body.what,
        tone: body.voice || ctx.t('reach.site.defaultTone'),
        questions: [1, 2, 3].map((n) => ctx.t(`reach.site.defaultQuestion${n}`)),
        source: 'questions',
      },
      0,
    );
    return { profile };
  }),

  handle(editSite, async ({ body }, ctx) => {
    const row = await profileOf(ctx, await may(ctx, 'reach.edit_site'));
    if (!row) throw notFound();
    // Only a word she actually changed marks the profile as edited.
    if (Object.keys(body).length > 0) {
      Object.assign(row, body, { edited: true });
      await forgetDraft(ctx, row.accountId);
    }
    await ctx.em.flush();
    return { profile: toSiteProfile(row) };
  }),

  handle(getFirstEmail, async (_req, ctx) => {
    const row = await firstEmailOf(ctx, account(ctx));
    return { firstEmail: row ? await asFirstEmail(ctx, row, await ownAddress(ctx)) : null };
  }),

  handle(draftFirstEmail, async (_req, ctx) => {
    const accountId = await may(ctx, 'reach.draft_first_email');
    const row = await draftFor(ctx, accountId);
    // Setup ends here: what was understood becomes the brain's first documents. The brain asks
    // again when it opens, so a hiccup there never stops her first email.
    await moveSiteToKnowledge(ctx, accountId).catch(() => false);
    return { firstEmail: await asFirstEmail(ctx, row, await ownAddress(ctx)) };
  }),

  handle(moveSite, async (_req, ctx) => ({
    moved: await moveSiteToKnowledge(ctx, await may(ctx, 'reach.move_site')),
  })),

  handle(sendFirstEmail, async (_req, ctx) => {
    const { sent, row, to } = await sendToSelf(ctx, await may(ctx, 'reach.send_first_email'));
    return {
      status: sent ? ('sent' as const) : ('failed' as const),
      firstEmail: await asFirstEmail(ctx, row, to),
    };
  }),

  handle(setupNext, async (_req, ctx) => setupFor(ctx, account(ctx))),

  // Reach's console (C-130): the sending health of every workspace, and Reach's own Pause and Resume, which
  // `flows` holds. The Owner role pauses and resumes; the Support role only reads. Both are enforced on the route.
  handle(listSending, async ({ query }, ctx) => sendingOf(ctx, query)),

  handle(pauseSending, async ({ params, body }, ctx) =>
    askFlows(ctx, 'flows.pause_workspace_sending', params.accountId, body.reason, paused),
  ),

  handle(resumeSending, async ({ params, body }, ctx) =>
    askFlows(ctx, 'flows.resume_workspace_sending', params.accountId, body.reason, resumed),
  ),

  // Where to write to Reach's team (C-130): the host's setting, asked by key by `flows`.
  handle(getSupport, async (_req, ctx) => {
    account(ctx);
    return { email: supportOf(ctx) };
  }),

  ...balanceRoutes,

  // Reach's operators' (C-128): they act for no workspace, so each route names the one it reads.
  handle(listWorkspaces, async ({ query }, ctx) => pageOfWorkspaces(ctx, query)),
  handle(listWorkspaceBalance, async ({ params }, ctx) => ({
    entries: await entriesOfWorkspace(ctx, params.accountId),
  })),
  // The staff's money (C-129): every top-up with what went back, and a period's totals.
  handle(listTopups, async ({ query }, ctx) => pageOfTopups(ctx, query)),
  // Money given back (C-129): one press at a time, held until Stripe answers.
  handle(refundTopup, async ({ params, body }, ctx) =>
    refund(ctx, params.topupId, { key: body.key, cents: body.cents, reason: body.reason }),
  ),
  // The services Reach depends on (C-131): Status's answer, asked once, and what Reach adds to it.
  handle(getProviders, async (_req, ctx) => providerRows(ctx)),
];
