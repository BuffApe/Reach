import {
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says.
  useAction as askPackage,
  type Ctx,
  notFound,
} from '@buffcore/server';
import type { z } from 'zod';
import { brainOf } from './ai-brain.ts';
import type { answerDraft, answerFor } from './ai-contract.ts';
import { dialsOf } from './ai-dials.ts';
import { writeDraft } from './ai-draft.ts';
import { AiDecisionEntity, AiDraftEntity, AiSuggestionEntity } from './ai-entity.ts';
import { sortMessage } from './ai-sort.ts';
import { aiOf } from './ai-views.ts';
import { dialOf, SURE_PERCENT } from './ai-vocabulary.ts';
import { alertHandover } from './alert-senders.ts';
import { HolderEntity, ItemEntity } from './entity.ts';
import { HELD, holdBy } from './holder.ts';
import { namesOf } from './previews.ts';
import { type Caller, membersOf, refuse } from './roles.ts';
import { threadOf } from './threads.ts';
import { summaryOf } from './views.ts';

/**
 * Her answer to "For you?" or "For Sam?" (C-022). One person holds a conversation: Yes takes it, or hands
 * it to the teammate (who is told); "No, I'm on it" takes it; No leaves it with nobody. A conversation
 * someone holds meanwhile is refused, and the question goes away with it. The AI never holds one itself.
 */
export async function answerForOn(
  ctx: Ctx,
  caller: Caller,
  id: string,
  answer: z.infer<typeof answerFor.body>['answer'],
) {
  const thread = await threadOf(ctx, caller.accountId, id);
  const asked = await ctx.em.findOne(
    AiSuggestionEntity,
    { threadId: id, answer: 'open' },
    { orderBy: { at: 'desc' } },
  );
  if (!asked) throw notFound();
  if (await ctx.em.findOne(HolderEntity, { threadId: id })) throw refuse(409, HELD);
  const mine = asked.memberId === caller.userId;
  if (answer === 'no') {
    asked.answer = 'no';
  } else if (mine || answer === 'mine') {
    await holdBy(ctx, caller.accountId, id, caller.userId);
    asked.answer = mine ? 'yes' : 'mine';
  } else {
    const target = (await membersOf(ctx, caller.accountId)).find(
      (m) => m.userId === asked.memberId,
    );
    if (!target || target.role === 'watcher') throw refuse(400, 'conversations.errors.cannotHold');
    await holdBy(ctx, caller.accountId, id, asked.memberId);
    await alertHandover(ctx, caller, id, asked.memberId);
    asked.answer = 'yes';
  }
  asked.answeredBy = caller.userId;
  await ctx.em.flush();
  return { thread: await summaryOf(ctx, caller, thread) };
}

/** The newest draft of a conversation that was not put away, or not found. */
async function draftOf(ctx: Ctx, threadId: string) {
  const rows = await ctx.em.find(
    AiDraftEntity,
    { threadId, awayAt: null },
    { orderBy: { at: 'desc' }, limit: 1 },
  );
  if (!rows[0]) throw notFound();
  return rows[0];
}

/**
 * Keep the reply she sent from the draft as an approved answer (C-030), so the next time someone asks
 * this the AI starts from it. It needs `knowledge`, and a reply sent from the draft.
 */
async function remember(ctx: Ctx, threadId: string, draftId: string) {
  const draft = await ctx.em.findOneOrFail(AiDraftEntity, { id: draftId });
  if (!draft.sentAt || draft.rememberedAt) return;
  // Both exist: the draft went out as her reply, to the mail it answered.
  const asked = await ctx.em.findOneOrFail(ItemEntity, { id: draft.itemId });
  const sent = await ctx.em.findOneOrFail(
    ItemEntity,
    { threadId, direction: 'out', kind: 'message' },
    { orderBy: { id: 'desc' } },
  );
  const kept = await askPackage(ctx, 'knowledge.remember', {
    body: {
      type: 'answer',
      question: asked.body.trim().slice(0, 2_000),
      reply: sent.body.trim().slice(0, 20_000),
      sourceThread: threadId,
    },
  });
  if (!('done' in kept)) throw refuse(409, 'conversations.errors.noBrain');
  draft.rememberedAt = new Date();
}

/**
 * What was done with the draft (C-022): use it (it only goes in her reply: nothing here sends), take it
 * back, put it away for good, or remember the answer she sent from it.
 */
export async function answerDraftOn(
  ctx: Ctx,
  caller: Caller,
  id: string,
  action: z.infer<typeof answerDraft.body>['action'],
) {
  const thread = await threadOf(ctx, caller.accountId, id);
  const draft = await draftOf(ctx, id);
  if (action === 'use') {
    if (!draft.body) throw refuse(409, 'conversations.errors.noDraft');
    draft.usedAt = new Date();
  } else if (action === 'unuse') {
    if (!draft.sentAt) draft.usedAt = null;
  } else if (action === 'away') {
    draft.awayAt = new Date();
  } else {
    // On Off the AI never offers to keep an answer (C-075), so a stale tap on it is refused.
    if ((await dialsOf(ctx)).of('remember') === 'off')
      throw refuse(409, 'conversations.errors.dialOff');
    await remember(ctx, id, draft.id);
  }
  await ctx.em.flush();
  return aiOf(ctx, thread);
}

/** Her own Send went from a draft she used: it was sent by her, and "Remember this answer" is offered. */
export async function markSent(ctx: Ctx, accountId: string, threadId: string, sentBy: string) {
  const used = await ctx.em.find(AiDraftEntity, {
    accountId,
    threadId,
    usedAt: { $ne: null },
    sentAt: null,
    awayAt: null,
  });
  if (!used.length) return;
  for (const row of used) {
    row.sentAt = new Date();
    row.sentBy = sentBy;
  }
  await ctx.em.flush();
}

/** "Put it back": a filed mail returns to the views so it can be answered. */
export async function unfileOn(ctx: Ctx, caller: Caller, id: string) {
  const thread = await threadOf(ctx, caller.accountId, id);
  const filed = await ctx.em.find(AiDecisionEntity, { threadId: id, filed: true });
  if (!filed.length) throw notFound();
  for (const row of filed) {
    row.filed = false;
    row.putBackAt = new Date();
  }
  thread.spam = false;
  thread.status = 'open';
  thread.snoozedUntil = null;
  await ctx.em.flush();
  return { thread: await summaryOf(ctx, caller, thread) };
}

/**
 * "Try again": ask for what did not come, on the latest mail: the sort when it never ran, or the draft
 * when the sort did and the draft did not. Nothing else on the conversation changes.
 */
export async function retryOn(ctx: Ctx, caller: Caller, id: string) {
  const thread = await threadOf(ctx, caller.accountId, id);
  const latest = await ctx.em.findOne(
    ItemEntity,
    { threadId: id, direction: 'in', kind: 'message' },
    { orderBy: { id: 'desc' } },
  );
  if (!latest) return aiOf(ctx, thread);
  const brain = await brainOf(ctx);
  if (!brain.on) return aiOf(ctx, thread);
  const decision = await ctx.em.findOne(AiDecisionEntity, { itemId: latest.id });
  if (!decision) {
    await sortMessage(ctx, latest.id);
  } else if (
    decision.needsReply &&
    // On Off no draft is due (C-075): there is nothing to try again.
    (await dialsOf(ctx)).of(dialOf(decision)) !== 'off' &&
    !(await ctx.em.findOne(AiDraftEntity, { itemId: latest.id }))
  ) {
    const name = (await namesOf(ctx, [thread])).get(thread.personId ?? '') ?? null;
    await writeDraft(ctx, thread, latest, {
      kind: decision.chosen,
      followUp: false,
      brain,
      unsure: decision.confidence < SURE_PERCENT,
      name,
    });
  }
  return aiOf(ctx, thread);
}
