import type { Ctx } from '@buffcore/server';
import { type Consent, ConsentEntity, ContactEntity } from './entity.ts';
import { CONSENT_CHANNELS, type ConsentChannel, type Standing } from './vocabulary.ts';

/** How far a merged record is followed to the person it became: far more than anyone merges. */
const CHAIN = 20;

/** What a person last said about each channel; null is a channel they have not answered about. */
export type Standings = Record<ConsentChannel, Consent | null>;

/** Nobody has said anything: every channel is unanswered. */
export const NOTHING: Standings = { email: null, text: null };

/** What consent reads as for a channel: what they said, or `unknown`. */
export const standingOf = (answers: Standings | undefined, channel: ConsentChannel): Standing =>
  (answers ?? NOTHING)[channel]?.state ?? 'unknown';

/**
 * The one rule for sending (C-007): only a person who agreed, on that channel. Not answering is not
 * agreeing, and a stop is not an agreement however it came to be.
 */
export const mayContact = (answers: Standings | undefined, channel: ConsentChannel): boolean =>
  standingOf(answers, channel) === 'agreed';

/** Who each record answers as (itself when it was never merged away), and which records were merged away. */
export async function becameOf(ctx: Ctx, accountId: string) {
  const merged = await ctx.em.find(ContactEntity, { accountId, mergedIntoId: { $ne: null } });
  const into = new Map(merged.map((row) => [row.id, row.mergedIntoId as string]));
  const becomes = (id: string) => {
    let current = id;
    for (let step = 0; step < CHAIN; step += 1) {
      const next = into.get(current);
      if (!next) break;
      current = next;
    }
    return current;
  };
  return { becomes, merged: [...into.keys()] };
}

/**
 * What stands for each person, by channel, from the append-only history: the latest answer, except
 * that a stop stands over anything else, so an opt-out is never undone by a later import or a yes
 * from the owner. A merged person answers for every record merged into them, so a stop on either
 * record is a stop for the person (and undoing the merge gives each their own back). Only people
 * with an answer are in the map. With `ids`, only those people are read.
 */
export async function standingsOf(
  ctx: Ctx,
  accountId: string,
  ids?: readonly string[],
): Promise<Map<string, Standings>> {
  const { becomes, merged } = await becameOf(ctx, accountId);
  // The records that answer for these people: themselves and everything merged into them.
  const wanted = ids ? new Set(ids) : null;
  const records = ids ? [...ids, ...merged.filter((id) => wanted?.has(becomes(id)))] : null;
  const rows = await ctx.em.find(
    ConsentEntity,
    // The channel's own answers: what they said about a topic is read apart (`topic-consent.ts`).
    { accountId, topic: null, ...(records ? { contactId: { $in: records } } : {}) },
    { orderBy: { at: 'asc', id: 'asc' } },
  );
  const standing = new Map<string, Standings>();
  for (const row of rows) {
    const person = becomes(row.contactId);
    const answers = standing.get(person) ?? { ...NOTHING };
    const held = answers[row.channel];
    // Oldest first: a later answer replaces an earlier one, but nothing replaces a stop but a stop,
    // and the person's own page (C-064), where they can take their stop back.
    if (row.state === 'stopped' || held?.state !== 'stopped' || row.source === 'page') {
      answers[row.channel] = row;
    }
    standing.set(person, answers);
  }
  return standing;
}

/** How many people stand at each answer, on each channel, among these people. */
export function countsOf(people: readonly string[], standing: Map<string, Standings>) {
  return CONSENT_CHANNELS.map((channel) => {
    const counts = { agreed: 0, notAgreed: 0, stopped: 0, unknown: 0 };
    for (const id of people) {
      const state = standingOf(standing.get(id), channel);
      if (state === 'agreed') counts.agreed += 1;
      else if (state === 'not-agreed') counts.notAgreed += 1;
      else if (state === 'stopped') counts.stopped += 1;
      else counts.unknown += 1;
    }
    return { channel, ...counts };
  });
}
