import { type Ctx, flushOrConflict, notFound } from '@buffcore/server';
import {
  AddressEntity,
  type Contact,
  ContactEntity,
  MergeEntity,
  type MergeMoved,
  TagEntity,
} from './entity.ts';
import { type Caller, refuse } from './roles.ts';
import { detailOf } from './views.ts';
import { AGAIN, UNDO_MINUTES } from './vocabulary.ts';
import { betterZone } from './zone.ts';

/** A person who is not merged away, or not found. */
async function liveOf(ctx: Ctx, accountId: string, id: string) {
  const found = await ctx.em.findOne(ContactEntity, { id, accountId, mergedIntoId: null });
  if (!found) throw notFound();
  return found;
}

/**
 * Bring the other person's addresses over to the kept one, but not one the kept one holds already.
 * The kept person's primary addresses stay the ones updates go to; an address of a channel they had
 * none of becomes their primary. What moved is returned, so undoing it can put it back.
 */
async function moveAddresses(ctx: Ctx, kept: Contact, other: Contact) {
  const held = [...(await ctx.em.find(AddressEntity, { contactId: kept.id }))];
  const theirs = await ctx.em.find(
    AddressEntity,
    { contactId: other.id },
    { orderBy: { isPrimary: 'desc', id: 'asc' } },
  );
  const moved: MergeMoved['addresses'] = [];
  for (const row of theirs) {
    if (held.some((it) => it.channel === row.channel && it.normalAddress === row.normalAddress)) {
      continue;
    }
    moved.push({ id: row.id, primary: row.isPrimary });
    row.contactId = kept.id;
    row.isPrimary = !held.some((it) => it.channel === row.channel && it.isPrimary);
    held.push(row);
  }
  return moved;
}

/** Give the kept person the tags the other has and they do not; the other keeps their own. */
async function copyTags(ctx: Ctx, kept: Contact, other: Contact) {
  const held = new Set(
    (await ctx.em.find(TagEntity, { contactId: kept.id })).map((row) => row.tag),
  );
  const added: string[] = [];
  for (const row of await ctx.em.find(TagEntity, { contactId: other.id })) {
    if (held.has(row.tag)) continue;
    added.push(
      ctx.em.create(TagEntity, {
        accountId: kept.accountId,
        contactId: kept.id,
        tag: row.tag,
        createdAt: new Date(),
      }).id,
    );
  }
  return added;
}

/**
 * Merge the other record into the kept person: their addresses and tags join the kept one's and the
 * record stays, pointing at them, so both histories are kept. It can be undone for ten minutes.
 */
export async function mergePeople(ctx: Ctx, caller: Caller, keptId: string, otherId: string) {
  if (keptId === otherId) throw refuse(400, 'contacts.errors.samePerson');
  const kept = await liveOf(ctx, caller.accountId, keptId);
  const other = await liveOf(ctx, caller.accountId, otherId);
  // Two merges of the same record at once: the first claims it, the second is told to try again.
  const claimed = await ctx.em.nativeUpdate(
    ContactEntity,
    { id: other.id, mergedIntoId: null },
    { mergedIntoId: kept.id },
  );
  if (!claimed) throw refuse(409, AGAIN);

  const before = {
    fullName: kept.fullName,
    zone: kept.zone,
    zoneFrom: kept.zoneFrom,
    kind: kept.kind ?? null,
  };
  const addresses = await moveAddresses(ctx, kept, other);
  const tagIds = await copyTags(ctx, kept, other);
  if (!kept.fullName && other.fullName) kept.fullName = other.fullName;
  // A person nobody sorted takes the kind of the record they were merged with; a kept kind stands.
  if (!kept.kind && other.kind) kept.kind = other.kind;
  const best = betterZone(
    { zone: kept.zone, from: kept.zoneFrom },
    { zone: other.zone, from: other.zoneFrom },
  );
  kept.zone = best.zone;
  kept.zoneFrom = best.from;
  other.mergedIntoId = kept.id;

  const now = new Date();
  const made = ctx.em.create(MergeEntity, {
    accountId: caller.accountId,
    keptId: kept.id,
    mergedId: other.id,
    mergedAt: now,
    undoUntil: new Date(now.getTime() + UNDO_MINUTES * 60_000),
    undoneAt: null,
    moved: { addresses, tagIds, kept: before } satisfies MergeMoved,
  });
  await flushOrConflict(ctx.em, AGAIN);
  return {
    person: await detailOf(ctx, kept),
    merge: { mergeId: made.id, until: made.undoUntil.toISOString() },
  };
}

/** Undo a merge while it can be: the two are separate again, each with what was theirs. */
export async function undoMerge(ctx: Ctx, caller: Caller, id: string) {
  const merge = await ctx.em.findOne(MergeEntity, { id, accountId: caller.accountId });
  if (!merge) throw notFound();
  if (merge.undoneAt) throw refuse(409, 'contacts.errors.alreadyUndone');
  if (merge.undoUntil.getTime() <= Date.now()) throw refuse(409, 'contacts.errors.undoLate');
  const kept = await ctx.em.findOne(ContactEntity, {
    id: merge.keptId,
    accountId: caller.accountId,
  });
  const other = await ctx.em.findOne(ContactEntity, {
    id: merge.mergedId,
    accountId: caller.accountId,
  });
  if (!kept || !other) throw notFound();
  // The kept person was merged into someone else since: that merge is undone first.
  if (kept.mergedIntoId) throw refuse(409, 'contacts.errors.undoBlocked');
  // Two undos at once: the first claims it.
  const claimed = await ctx.em.nativeUpdate(
    MergeEntity,
    { id: merge.id, undoneAt: null },
    { undoneAt: new Date() },
  );
  if (!claimed) throw refuse(409, 'contacts.errors.alreadyUndone');

  const moved = merge.moved as MergeMoved;
  for (const back of moved.addresses) {
    const row = await ctx.em.findOne(AddressEntity, { id: back.id, contactId: kept.id });
    if (!row) continue;
    row.contactId = other.id;
    row.isPrimary = back.primary;
  }
  if (moved.tagIds.length > 0) await ctx.em.nativeDelete(TagEntity, { id: { $in: moved.tagIds } });
  kept.fullName = moved.kept.fullName;
  kept.zone = moved.kept.zone;
  kept.zoneFrom = moved.kept.zoneFrom;
  kept.kind = moved.kept.kind ?? null;
  other.mergedIntoId = null;
  merge.undoneAt = new Date();
  await flushOrConflict(ctx.em, AGAIN);
  return { person: await detailOf(ctx, kept) };
}
