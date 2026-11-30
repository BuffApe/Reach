import { findPeople } from '@buffcore/modules/identity';
import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { brainOf } from './ai-brain.ts';
import type { aiThread } from './ai-contract.ts';
import { dialsOf } from './ai-dials.ts';
import {
  type AiDecision,
  AiDecisionEntity,
  type AiDraft,
  AiDraftEntity,
  AiSuggestionEntity,
} from './ai-entity.ts';
import { switchOf } from './ai-switch.ts';
import { dialOf, sureOf } from './ai-vocabulary.ts';
import { HolderEntity, ItemEntity, type Thread } from './entity.ts';
import { namesOf } from './previews.ts';

type Shape = z.infer<typeof aiThread>;

/** A sort or a draft just asked for is on its way for this long; after it, it did not come. */
export const DRAFTING_MS = 120_000;
/** A mail older than this that was never sorted is history from before the AI, not a failure. */
const FAILED_MS = 24 * 3_600_000;

/** First name of someone: the first word of their name. */
const firstOf = (name: string | null | undefined) => name?.trim().split(/\s+/)[0] || null;

/** The words the AI wrote with `{name}` and `{mate}` in them, as people read them. */
export const said = (text: string, name: string | null, mate: string | null) =>
  text
    .replace(/\{name\}/g, firstOf(name) ?? 'they')
    .replace(/\{mate\}/g, firstOf(mate) ?? 'a teammate');

/** The newest row of a conversation, or none. */
const newest = <T extends { at: Date }>(rows: readonly T[]): T | undefined =>
  [...rows].sort((a, b) => b.at.getTime() - a.at.getTime())[0];

/**
 * A draft as the thread shows it. On Off (C-075) a draft still waiting (ready, or the "write it yourself"
 * card) is held back, not thrown away: it comes back when its dial moves up. One already in her reply, or
 * sent, stays what it is.
 */
function draftOf(row: AiDraft | undefined, held: boolean): Shape['draft'] {
  if (!row || row.awayAt) return null;
  const state = row.sentAt ? 'sent' : row.usedAt ? 'used' : row.body ? 'ready' : 'unsure';
  if (held && (state === 'ready' || state === 'unsure')) return null;
  return {
    id: row.id,
    state,
    body: row.body,
    sure: sureOf(row.confidence),
    why: row.why,
    followUp: row.followUp,
    remembered: Boolean(row.rememberedAt),
  };
}

/** `drafting` while a sort or a draft is on its way, `failed` once it plainly is not coming. */
async function statusOf(
  ctx: Ctx,
  thread: Thread,
  decision: AiDecision | undefined,
  draft: AiDraft | undefined,
  dialOff: boolean,
): Promise<Shape['status']> {
  const now = Date.now();
  if (!decision) {
    const latest = await ctx.em.findOne(
      ItemEntity,
      { threadId: thread.id, direction: 'in', kind: 'message' },
      { orderBy: { id: 'desc' } },
    );
    if (!latest || thread.spam || !latest.body.trim()) return 'on';
    const age = now - latest.at.getTime();
    return age < DRAFTING_MS ? 'drafting' : age < FAILED_MS ? 'failed' : 'on';
  }
  // On Off no draft was due, so none is on its way and none failed (C-075).
  if (!decision.needsReply || draft || dialOff) return 'on';
  return now - decision.at.getTime() < DRAFTING_MS ? 'drafting' : 'failed';
}

/**
 * What the AI says on one conversation: off until the business taught it something, else what it sorted
 * the latest mail as, who it thinks it is for (only while nobody holds it and nobody answered), and its
 * draft. Names come back filled in.
 */
export async function aiOf(ctx: Ctx, thread: Thread): Promise<Shape> {
  if (!(await brainOf(ctx)).on) {
    return { status: 'off', sort: null, forMate: null, draft: null, remember: false };
  }
  // Switched off (C-032): what it did stays as a fact, its waiting draft stays usable, and nothing
  // is on its way, so the thread never says it is writing or that it failed.
  const switched = await switchOf(ctx);
  const off =
    !switched.on && switched.at ? { by: switched.by, at: switched.at.toISOString() } : undefined;
  const where = { threadId: thread.id };
  const decision = newest(await ctx.em.find(AiDecisionEntity, where));
  const draftRow = newest(await ctx.em.find(AiDraftEntity, where));
  // The dial of this mail (C-075): its kind's, or its flag's. Off holds a waiting draft back.
  const dials = await dialsOf(ctx);
  // A nudge on a thread nothing was sorted on follows the support dial, as the nudge itself does.
  const dial = decision ? dialOf(decision) : 'support';
  const setting = dials.of(dial);
  const status = off ? 'on' : await statusOf(ctx, thread, decision, draftRow, setting === 'off');
  const name = (await namesOf(ctx, [thread])).get(thread.personId ?? '') ?? null;
  const held = await ctx.em.findOne(HolderEntity, where);
  const asked = held
    ? undefined
    : newest(await ctx.em.find(AiSuggestionEntity, { ...where, answer: 'open' }));
  const mate = asked ? ((await findPeople(ctx.em, [asked.memberId]))[0]?.name ?? null) : null;
  return {
    status,
    sort: decision
      ? {
          kind: decision.chosen,
          sure: sureOf(decision.confidence),
          why: said(decision.why, name, null),
          filed: decision.filed,
          costMicros: decision.costMicros + (draftRow?.costMicros ?? 0),
          drafted: Boolean(draftRow && draftRow.costMicros > 0),
          dial: { kind: dial, setting },
        }
      : null,
    forMate: asked ? { memberId: asked.memberId, why: said(asked.why, name, mate) } : null,
    draft: draftOf(draftRow, setting === 'off'),
    // Whether she is offered to keep an answer she sent: never on Off (C-075).
    remember: dials.of('remember') !== 'off',
    ...(off ? { off } : {}),
  };
}
