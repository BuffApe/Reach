import { type Ctx, callerAccountId, forbidden, handle } from '@buffcore/server';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import { want } from './flow-step.ts';
import { BETA_FEEDBACK } from './once-vocabulary.ts';
import { findUpdate, getUpdateReplies, type REPLY_KINDS } from './reply-contract.ts';
import { UpdateEntity } from './update-entity.ts';
import { findUpdate as updateOf } from './update-views.ts';

const account = (ctx: Ctx) => {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  return accountId;
};

/** A reply as `conversations` lists it: who wrote it, what it was taken as and the conversation it opened. */
interface Listed {
  id: string;
  name: string | null;
  peer: string;
  kind: (typeof REPLY_KINDS)[number];
  words: string;
  at: string;
  threadId: string | null;
}

/** What an update's replies need of other packages, and what they say of an email (C-023). */
export const replyRoutes = [
  // Which update an email was a copy of: `conversations` asks it to link a reply to what it answered.
  handle(findUpdate, async ({ query }, ctx) => {
    const accountId = account(ctx);
    const copy = await ctx.em.findOne(UpdateDeliveryEntity, {
      accountId,
      messageId: query.messageId,
    });
    const update = copy
      ? await ctx.em.findOne(UpdateEntity, { id: copy.updateId, accountId, investor: null })
      : null;
    if (copy) return { update: update ? { id: update.id, subject: update.subject } : null };
    const reply = await ctx.em.execute<{ found: number }[]>(
      `
      select 1 as found
        from flows_run_step s join flows_run r on r.id = s.run_id
        join flows_flow f on f.id = r.flow_id
       where s.account_id = ? and s.kind = 'send' and s.reason = 'sent'
         and s.detail->>'message' = ? and f.playbook = ?
         and f.playbook_recipe @> '[{"id":"tell"}]'::jsonb
       limit 1`,
      [accountId, query.messageId, BETA_FEEDBACK],
    );
    return { update: null, ...(reply.length ? { betaFeedback: true } : {}) };
  }),

  handle(getUpdateReplies, async ({ params }, ctx) => {
    const update = await updateOf(ctx, account(ctx), params.id);
    const asked = await want<{ replies: Listed[] }>(ctx, 'conversations.list_replies', {
      query: { updateId: update.id },
    });
    // Without `conversations` nothing reads replies: there are none to list.
    const replies = 'done' in asked ? asked.done.replies : [];
    return {
      replies: replies.map(({ id, name, peer, kind, words, at, threadId }) => ({
        id,
        name: name ?? peer,
        kind,
        words,
        at,
        threadId,
      })),
    };
  }),
];
