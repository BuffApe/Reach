import type { Ctx } from '@buffcore/server';
import { askAi } from './ai-ask.ts';
import { type Brain, recallFor } from './ai-brain.ts';
import { carryCost } from './ai-cost.ts';
import { AiDraftEntity } from './ai-entity.ts';
import { fillName, mask, promisesTooMuch, scrub } from './ai-guard.ts';
import type { WriteInput, Written } from './ai-purposes.ts';
import {
  DRAFT_COST_MICROS,
  type SortKind,
  THREAD_CHARS,
  THREAD_MESSAGES,
  WRITE_PURPOSE,
} from './ai-vocabulary.ts';
import { type Item, ItemEntity, type Thread } from './entity.ts';
import { saveNew } from './threads.ts';

/** How a draft is asked for: what the mail was sorted as, whether it is a nudge, and what the brain says. */
export interface DraftAsk {
  kind: SortKind;
  followUp: boolean;
  brain: Brain;
  /** The sort was not sure what this is: no draft is written, and the card says so. */
  unsure: boolean;
  /** The person's name, for `{name}`: from `contacts`, or none. */
  name: string | null;
}

/** The last few messages of a conversation, oldest first, as the AI reads them: no address, no name. */
async function threadFor(ctx: Ctx, thread: Thread, name: string | null) {
  const found = await ctx.em.find(
    ItemEntity,
    { threadId: thread.id, kind: 'message' },
    { orderBy: { id: 'desc' }, limit: THREAD_MESSAGES },
  );
  return found.reverse().map((item) => ({
    from: item.direction === 'in' ? ('them' as const) : ('us' as const),
    text: mask(scrub(item.body, THREAD_CHARS), name),
  }));
}

/**
 * The words that count as "shown" for a draft: what the team already wrote in the thread and what the
 * business taught the AI. What the person wrote is not an offer, so a refund they ask for is not one.
 */
const shownOf = (
  thread: readonly { from: string; text: string }[],
  known: readonly { text: string }[],
) =>
  [...thread.filter((m) => m.from === 'us').map((m) => m.text), ...known.map((k) => k.text)].join(
    '\n',
  );

/**
 * Write the draft for `item` (the message it answers; a follow-up's, the email she sent), on Suggest: it
 * only waits in a row for her, and the caller has seen that there is none yet. Not sure (the sort, the
 * AI, or the thread says nothing to answer from), the row has no words: "Write it yourself". When the AI
 * can't answer at all there is no row, and the thread says it couldn't, with Try again; the mail is left
 * as it was. A draft that promises a refund or a day nobody offered is thrown away the same way as one
 * the AI wasn't sure of.
 */
export async function writeDraft(ctx: Ctx, thread: Thread, item: Item, ask: DraftAsk) {
  const keep = async (fields: { body: string; confidence: number; why: string; cost: number }) => {
    const row = ctx.em.create(AiDraftEntity, {
      accountId: thread.accountId,
      threadId: thread.id,
      itemId: item.id,
      purpose: WRITE_PURPOSE,
      followUp: ask.followUp,
      body: fields.body,
      confidence: fields.confidence,
      why: fields.why,
      costMicros: fields.cost,
      at: new Date(),
      usedAt: null,
      sentAt: null,
      sentBy: null,
      rememberedAt: null,
      awayAt: null,
    });
    await saveNew(ctx, [row], 'conversations.errors.again');
    await carryCost(ctx, row.id, row.costMicros);
  };
  if (ask.unsure) return keep({ body: '', confidence: 0, why: '', cost: 0 });

  const messages = await threadFor(ctx, thread, ask.name);
  const recalled = await recallFor(
    ctx,
    messages.filter((m) => m.from === 'them').at(-1)?.text ?? '',
    thread.personId ?? null,
  );
  const input: WriteInput = {
    language: ctx.locale,
    tone: ask.brain.tone,
    kind: ask.kind,
    followUp: ask.followUp,
    subject: '',
    thread: messages,
    known: recalled.known,
    memories: recalled.memories,
  };
  const answer = await askAi<Written>(ctx, {
    purpose: WRITE_PURPOSE,
    input,
    ...(thread.personId ? { personId: thread.personId } : {}),
  });
  // The AI could not answer: no row, so the thread can say so and offer to try again.
  if (!answer) return;
  const words = fillName(answer.draft.trim(), ask.name);
  const sure = answer.enough && !promisesTooMuch(words, shownOf(messages, recalled.known));
  if (!sure) return keep({ body: '', confidence: 0, why: '', cost: DRAFT_COST_MICROS });
  const used = answer.usedKnown ? recalled.known[answer.usedKnown - 1] : undefined;
  return keep({
    body: words,
    confidence: Math.round(answer.confidence * 100),
    why: used
      ? ctx.t('conversations.ai.from.known', { title: used.title })
      : ctx.t('conversations.ai.from.thread'),
    cost: DRAFT_COST_MICROS,
  });
}
