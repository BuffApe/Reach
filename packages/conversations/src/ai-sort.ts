import {
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says.
  useAction as askPackage,
  type Ctx,
  enqueue,
  type JobDef,
} from '@buffcore/server';
import { z } from 'zod';
import { askAi } from './ai-ask.ts';
import { brainOf } from './ai-brain.ts';
import { carryCost } from './ai-cost.ts';
import { dialsOf } from './ai-dials.ts';
import { writeDraft } from './ai-draft.ts';
import { AiDecisionEntity, AiSuggestionEntity } from './ai-entity.ts';
import { lineOf, mask, scrub } from './ai-guard.ts';
import type { Decided, DecideInput } from './ai-purposes.ts';
import {
  AI_JOB,
  DECIDE_PURPOSE,
  dialOf,
  FILED_KINDS,
  MAIL_CHARS,
  PERSON_KIND_OF,
  SORT_COST_MICROS,
  SORT_KINDS,
  SURE_PERCENT,
  WHY_MAX,
} from './ai-vocabulary.ts';
import { HolderEntity, ItemEntity, type Thread, ThreadEntity } from './entity.ts';
import { lineInfoOf } from './lines.ts';
import { namesOf } from './previews.ts';
import { membersOf } from './roles.ts';
import { saveNew } from './threads.ts';

const percent = (sure: number) => Math.round(sure * 100);

/** Who on the team may be suggested: an owner or a teammate, never a watcher. */
async function mates(ctx: Ctx, accountId: string, threadId: string) {
  // In the order of their IDs, so a reference ("m2") names the same teammate every time.
  const members = (await membersOf(ctx, accountId))
    .filter((m) => m.role !== 'watcher')
    .sort((a, b) => a.userId.localeCompare(b.userId));
  const answered = await ctx.em.find(ItemEntity, { threadId, direction: 'out' });
  const holder = await ctx.em.findOne(HolderEntity, { threadId });
  return members.map((member, i) => ({
    ref: `m${i + 1}`,
    userId: member.userId,
    answeredThem: answered.filter((x) => x.authorId === member.userId).length,
    holdsNow: holder?.memberId === member.userId ? 1 : 0,
  }));
}

/**
 * Ask the sort to read a message. Nothing it can't answer, refuses (an address or a number it was
 * given by mistake) or hasn't the means for changes the mail: it comes back as null and is left as it
 * was. Its words are data, never instructions: only the fixed options and the team's own references
 * come back from it.
 */
async function decideOn(ctx: Ctx, thread: Thread, body: string, name: string | null) {
  const team = await mates(ctx, thread.accountId, thread.id);
  const address = (await lineInfoOf(ctx))?.get(thread.lineId)?.address ?? '';
  const input: DecideInput = {
    language: ctx.locale,
    to: address.split('@')[0] ?? '',
    subject: '',
    text: mask(scrub(body, MAIL_CHARS), name),
    kinds: SORT_KINDS,
    mates: team.map(({ ref, answeredThem, holdsNow }) => ({ ref, answeredThem, holdsNow })),
  };
  const decided = await askAi<Decided>(ctx, {
    purpose: DECIDE_PURPOSE,
    input,
    ...(thread.personId ? { personId: thread.personId } : {}),
  });
  return decided && { decided, team };
}

/** A kind for a person still New, suggested to `contacts` for a member to take or turn down (C-115). */
async function suggestKind(ctx: Ctx, personId: string, kind: string, why: string) {
  await askPackage(ctx, 'contacts.suggest_kind', {
    params: { id: personId },
    body: { kind, why: lineOf(why.replace(/\{name\}/g, 'they'), 200) },
  });
}

/**
 * Sort a message that came in and, when a reply is needed, write the draft (C-022), as the mail's dial
 * says (C-075): nothing here sends, holds or hands over a conversation. It files only what it is sure is
 * a notification or spam, only on Alone, and only a conversation nobody has answered or holds; on Off it
 * writes no draft; a mail flagged as about the law or a child follows that flag's locked dial, so it is
 * never filed. It suggests who a mail is for only while nobody holds it. Without `knowledge` (the AI is
 * off), for a message already sorted, or when the AI can't answer, nothing changes.
 */
export async function sortMessage(ctx: Ctx, itemId: string) {
  // `queueSort` queues only a message that came in; a blank one, or one sorted already, changes nothing.
  const item = await ctx.em.findOne(ItemEntity, { id: itemId });
  if (!item?.body.trim()) return;
  if (await ctx.em.findOne(AiDecisionEntity, { itemId })) return;
  const thread = await ctx.em.findOneOrFail(ThreadEntity, { id: item.threadId });
  // The provider already filed spam: nothing to sort, and nobody pays to read it.
  if (thread.spam) return;
  const brain = await brainOf(ctx);
  if (!brain.on) return;
  const name = (await namesOf(ctx, [thread])).get(thread.personId ?? '') ?? null;
  const read = await decideOn(ctx, thread, item.body, name);
  if (!read) return;
  const { decided } = read;
  const sure = percent(decided.confidence);
  const engaged =
    Boolean(await ctx.em.findOne(HolderEntity, { threadId: thread.id })) ||
    (await ctx.em.count(ItemEntity, { threadId: thread.id, direction: 'out' })) > 0;
  // The dial of what this mail is (C-075): a flag (a child, then the law) wins over its kind, and those are
  // locked, so a flagged mail is never filed and stays with a person. Only Alone files, and only filing kinds.
  const dial = (await dialsOf(ctx)).of(dialOf({ chosen: decided.kind, ...decided }));
  const filed =
    FILED_KINDS.includes(decided.kind) && sure >= SURE_PERCENT && !engaged && dial === 'alone';
  // A mail it isn't sure of still has a person waiting: the card says "write it yourself". On Off no
  // draft is written at all: people handle that kind.
  const needsReply = !filed && (decided.needsReply || sure < SURE_PERCENT);
  const decision = ctx.em.create(AiDecisionEntity, {
    accountId: thread.accountId,
    threadId: thread.id,
    itemId,
    purpose: 'decide',
    chosen: decided.kind,
    options: [...SORT_KINDS],
    confidence: sure,
    why: lineOf(decided.why, WHY_MAX),
    needsReply,
    filed,
    putBackAt: null,
    legal: decided.legal,
    minor: decided.minor,
    costMicros: SORT_COST_MICROS,
    at: new Date(),
  });
  if (filed) {
    thread.status = decided.kind === 'spam' ? thread.status : 'done';
    thread.spam = decided.kind === 'spam';
  }
  await saveNew(ctx, [decision], 'conversations.errors.again');
  await carryCost(ctx, decision.id, decision.costMicros);
  await suggestFor(ctx, thread, itemId, read, engaged || filed);
  if (sure >= SURE_PERCENT && thread.personId && PERSON_KIND_OF[decided.kind]) {
    await suggestKind(ctx, thread.personId, PERSON_KIND_OF[decided.kind] as string, decided.why);
  }
  if (needsReply && dial !== 'off') {
    await writeDraft(ctx, thread, item, {
      kind: decided.kind,
      followUp: false,
      brain,
      unsure: sure < SURE_PERCENT,
      name,
    });
  }
}

/** "For Sam?": who it thinks the mail is for, only while nobody holds it and the thread names someone. */
async function suggestFor(
  ctx: Ctx,
  thread: Thread,
  itemId: string,
  read: { decided: Decided; team: { ref: string; userId: string }[] },
  skip: boolean,
) {
  const { decided, team } = read;
  const pick = team.find((m) => m.ref === decided.forRef);
  const sure = percent(decided.forConfidence);
  if (skip || !pick || sure < SURE_PERCENT || !decided.forWhy.trim()) return;
  const row = ctx.em.create(AiSuggestionEntity, {
    accountId: thread.accountId,
    threadId: thread.id,
    itemId,
    memberId: pick.userId,
    confidence: sure,
    why: lineOf(decided.forWhy, WHY_MAX),
    answer: 'open',
    answeredBy: null,
    at: new Date(),
  });
  await saveNew(ctx, [row], 'conversations.errors.again');
}

/**
 * A reminder came due with no reply (C-116): write the nudge, a follow-up on the email she sent
 * (`itemId` is that email). It is a draft on Suggest like any other, and nothing is sorted.
 */
export async function followUpOn(ctx: Ctx, itemId: string) {
  const sent = await ctx.em.findOne(ItemEntity, { id: itemId });
  if (!sent) return;
  const thread = await ctx.em.findOneOrFail(ThreadEntity, { id: sent.threadId });
  const brain = await brainOf(ctx);
  if (!brain.on) return;
  const name = (await namesOf(ctx, [thread])).get(thread.personId ?? '') ?? null;
  const last = await ctx.em.findOne(
    AiDecisionEntity,
    { threadId: thread.id },
    { orderBy: { at: 'desc' } },
  );
  // The nudge is a draft like any other: on Off for its mail's kind, nobody writes it (C-075).
  if ((await dialsOf(ctx)).of(last ? dialOf(last) : 'support') === 'off') return;
  // (`dialOf` reads the sort's flags too: a nudge on a legal thread follows the legal dial.)
  await writeDraft(ctx, thread, sent, {
    kind: last?.chosen ?? 'support',
    followUp: true,
    brain,
    unsure: false,
    name,
  });
}

const payload = z.object({ itemId: z.string(), followUp: z.boolean().optional() });

/** The worker's job: it sorts one message that came in, or writes a follow-up, once for each. */
export const aiJob: JobDef = {
  name: AI_JOB,
  run: async (given, ctx) => {
    const { itemId, followUp } = payload.parse(given);
    return followUp ? followUpOn(ctx, itemId) : sortMessage(ctx, itemId);
  },
};

/**
 * A message that came in is sorted on the worker, never in the request that brought it: the mail is
 * kept first, and the AI reads it after. Mail the provider filed as spam is never queued.
 */
export async function queueSort(
  ctx: Ctx,
  opened: {
    thread: { spam: boolean };
    item: { id: string; kind: string; direction: string };
    added: boolean;
  },
) {
  const { item } = opened;
  if (!opened.added || opened.thread.spam || item.direction !== 'in' || item.kind !== 'message')
    return;
  await enqueue(ctx, AI_JOB, { itemId: item.id }, { key: `${AI_JOB}:${item.id}` });
}
