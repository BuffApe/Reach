import {
  AppError,
  type Ctx,
  callerAccountId,
  flushOrConflict,
  forbidden,
  handle,
  notFound,
} from '@buffcore/server';
import { lineFor, ownLine } from './flow-line.ts';
import { pauseOf } from './pause.ts';
import { may } from './rights.ts';
import { supportOf } from './support.ts';
import { TemplateEntity, TemplateVersionEntity } from './template-entity.ts';
import { approve, release, undo } from './update-approve.ts';
import { countAudience, type Filter, peekAudience, refuseForeignTopic } from './update-audience.ts';
import { cardOf } from './update-card.ts';
import {
  changeUpdate,
  getUpdate,
  getUpdateCard,
  getUpdatePeople,
  listUpdates,
  releaseUpdate,
  sendUpdate,
  startUpdate,
  undoUpdate,
} from './update-contract.ts';
import { draftWords } from './update-draft.ts';
import { syncFlow } from './update-flow.ts';
import { keepAudience, saveDraft } from './update-start.ts';
import {
  audienceOf,
  findUpdate,
  nameOf,
  refuseIfGone,
  updateRows,
  viewOf,
} from './update-views.ts';
import { DEFAULT_TAG, DEFAULT_TOPIC, NAMED_MAX } from './update-vocabulary.ts';

const account = (ctx: Ctx) => {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  return accountId;
};

/** The kinds of template an update starts from. */
const STARTS_FROM = ['newsletter', 'updates'] as const;

/** The newsletter or updates template an update starts from: the one she names, else her newest. */
async function templateFor(ctx: Ctx, accountId: string, id: string | undefined) {
  const found = await ctx.em.findOne(
    TemplateEntity,
    { accountId, purpose: { $in: [...STARTS_FROM] }, ...(id ? { id } : {}) },
    { orderBy: { createdAt: 'desc', id: 'desc' } },
  );
  if (id && !found) throw notFound();
  if (!found) return null;
  // A template always has the version in use.
  const version = await ctx.em.findOneOrFail(TemplateVersionEntity, {
    templateId: found.id,
    number: found.currentVersion,
  });
  return { id: found.id, subject: version.subject, body: version.body };
}

export const updateRoutes = [
  handle(listUpdates, async (_req, ctx) => {
    const accountId = account(ctx);
    const pause = await pauseOf(ctx, accountId);
    return {
      updates: await updateRows(ctx, accountId),
      paused: !pause?.pausedAt
        ? null
        : pause.heldBy === 'reach'
          ? { by: 'reach' as const, support: await supportOf(ctx) }
          : pause.pausedBy
            ? { by: 'rule' as const, updateId: pause.pausedBy }
            : null,
    };
  }),

  handle(startUpdate, async ({ body }, ctx) => {
    const accountId = await may(ctx, 'flows.start_update');
    const now = new Date();
    const template = await templateFor(ctx, accountId, body.template);
    // Her beta users who agreed to Product updates; with nobody tagged so, everyone who agreed to it.
    const tagged: Filter = { tag: DEFAULT_TAG };
    let filter = tagged;
    let counted = await countAudience(ctx, filter, DEFAULT_TOPIC);
    if (counted.total === 0) {
      filter = {};
      counted = await countAudience(ctx, filter, DEFAULT_TOPIC);
    }
    // The workspace's own email line, asked of `channels` by key: none when it has no email line yet.
    const line = await lineFor(ctx, 'email');
    const written = await draftWords(ctx, { intent: body.intent, note: body.note, template });
    const update = await saveDraft(
      ctx,
      accountId,
      {
        intent: body.intent,
        note: body.note,
        subject: written.subject,
        body: written.body,
        lineId: 'done' in line ? line.done : null,
        templateId: template?.id,
        filter,
        counted,
      },
      now,
    );
    return viewOf(ctx, update, now);
  }),

  handle(getUpdate, async ({ params }, ctx) =>
    viewOf(ctx, await findUpdate(ctx, account(ctx), params.id)),
  ),

  // A look at the card: its checks and its cost, as the gate would say them now. Nothing is held or kept.
  handle(getUpdateCard, async ({ params }, ctx) =>
    cardOf(ctx, await findUpdate(ctx, account(ctx), params.id)),
  ),

  handle(changeUpdate, async ({ params, body }, ctx) => {
    const accountId = await may(ctx, 'flows.change_update');
    const update = await findUpdate(ctx, accountId, params.id);
    refuseIfGone(update);
    // Every ID is checked before anything is stored: the line and the topic must be the workspace's own.
    if (body.lineId !== undefined) {
      const line = await ownLine(ctx, body.lineId);
      if (line.kind !== 'email') {
        throw new AppError({
          code: 'bad_request',
          status: 400,
          messageKey: 'flows.errors.notYourLine',
        });
      }
    }
    if (body.topic !== undefined) await refuseForeignTopic(ctx, body.topic);
    if (body.lineId !== undefined) update.lineId = body.lineId;
    if (body.subject !== undefined) update.subject = body.subject;
    if (body.body !== undefined) update.body = body.body;
    if (body.when !== undefined) update.whenKind = body.when;
    if (body.topic !== undefined && body.topic !== update.topic) {
      update.topic = body.topic;
      // Who gets it follows the topic: asked of `contacts` again, and kept as counts only.
      const kept = await audienceOf(ctx, update);
      const counted = await countAudience(ctx, kept.filter, update.topic);
      keepAudience(ctx, update, kept.filter, counted, new Date(), kept);
    }
    await syncFlow(ctx, update);
    await flushOrConflict(ctx.em);
    return viewOf(ctx, update);
  }),

  // She approves it: the money is held whole, then each person's run goes at their time. Only a draft or one she undid.
  handle(sendUpdate, async ({ params }, ctx) => {
    const update = await findUpdate(ctx, await may(ctx, 'flows.send_update'), params.id);
    refuseIfGone(update);
    await approve(ctx, update, update.whenKind);
    await flushOrConflict(ctx.em);
    return viewOf(ctx, update);
  }),

  // Undo, until it goes: whoever it has not reached is stopped and what it held is given back.
  handle(undoUpdate, async ({ params }, ctx) => {
    const update = await findUpdate(ctx, await may(ctx, 'flows.undo_update'), params.id);
    await undo(ctx, update);
    await flushOrConflict(ctx.em);
    return viewOf(ctx, update);
  }),

  // After a top-up, one tap: the update held whole for the balance goes now.
  handle(releaseUpdate, async ({ params }, ctx) => {
    const update = await findUpdate(ctx, await may(ctx, 'flows.release_update'), params.id);
    await release(ctx, update);
    await flushOrConflict(ctx.em);
    return viewOf(ctx, update);
  }),

  handle(getUpdatePeople, async ({ params }, ctx) => {
    const accountId = account(ctx);
    const update = await findUpdate(ctx, accountId, params.id);
    const { filter } = await audienceOf(ctx, update);
    const asked = await peekAudience(ctx, filter, update.topic, NAMED_MAX);
    return {
      topic: update.topic,
      agreed: asked.agreed,
      people: asked.people.map((one) => ({ id: one.id, name: nameOf(one), heard: one.heard })),
    };
  }),
];
