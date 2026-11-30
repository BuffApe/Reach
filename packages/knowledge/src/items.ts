import { type Ctx, notFound, pageOf } from '@buffcore/server';
import type { z } from 'zod';
import type { forget, list, recall, remember } from './contract.ts';
import {
  AnswerEntity,
  answerItem,
  DocumentEntity,
  documentItem,
  type Item,
  MemoryEntity,
  memoryItem,
} from './entity.ts';
import { namesOf } from './names.ts';
import { search } from './search.ts';
import { sensitiveReason } from './sensitive.ts';

/** Keep what a person or a package hands over, unless it is a memory holding what none may hold. */
export async function keep(ctx: Ctx, accountId: string, body: z.infer<typeof remember.body>) {
  if (body.type === 'document') {
    const row = ctx.em.create(DocumentEntity, { ...withoutType(body), accountId });
    await ctx.em.flush();
    return { status: 'kept' as const, reason: null, item: documentItem(row) };
  }
  if (body.type === 'answer') {
    const row = ctx.em.create(AnswerEntity, { ...withoutType(body), accountId });
    await ctx.em.flush();
    return { status: 'kept' as const, reason: null, item: answerItem(row) };
  }
  const reason = sensitiveReason(body.text);
  if (reason) return { status: 'refused' as const, reason, item: null };
  const row = ctx.em.create(MemoryEntity, { ...withoutType(body), accountId });
  await ctx.em.flush();
  return { status: 'kept' as const, reason: null, item: memoryItem(row, new Map()) };
}

const withoutType = <T extends { type: string }>({ type: _type, ...rest }: T) => rest;

/** What is known about a question, each with its source; a named person's memories come with their name. */
export async function recallFor(ctx: Ctx, accountId: string, query: z.infer<typeof recall.query>) {
  const hits = await search(ctx, accountId, query.question, query.subjectId, query.limit);
  const names = await namesOf(
    ctx,
    hits.map((hit) => hit.subject?.id ?? null),
  );
  return {
    items: hits.map((hit) =>
      hit.subject
        ? { ...hit, subject: { ...hit.subject, name: names.get(hit.subject.id) ?? null } }
        : hit,
    ),
  };
}

/** A page of one type, newest first. */
export async function pageOfItems(ctx: Ctx, accountId: string, query: z.infer<typeof list.query>) {
  const where = { accountId, ...(query.cursor ? { id: { $lt: query.cursor } } : {}) };
  const options = { orderBy: { id: 'desc' as const }, limit: query.limit + 1 };
  let items: Item[];
  if (query.type === 'document') {
    items = (await ctx.em.find(DocumentEntity, where, options)).map(documentItem);
  } else if (query.type === 'answer') {
    items = (await ctx.em.find(AnswerEntity, where, options)).map(answerItem);
  } else {
    const rows = await ctx.em.find(
      MemoryEntity,
      { ...where, ...(query.subjectId ? { subjectId: query.subjectId } : {}) },
      options,
    );
    const names = await namesOf(
      ctx,
      rows.slice(0, query.limit).map((row) => row.subjectId),
    );
    items = rows.map((row) => memoryItem(row, names));
  }
  return pageOf(items, query.limit);
}

/** Change the words of one document, keeping its title, source and date. Not a document: not found. */
export async function change(ctx: Ctx, accountId: string, id: string, text: string) {
  const row = await ctx.em.findOne(DocumentEntity, { id, accountId });
  if (!row) throw notFound();
  row.text = text;
  await ctx.em.flush();
  return { item: documentItem(row) };
}

/**
 * Erase for good: the rows go, not a mark on them, and nothing is derived from them (the search
 * reads the text as it is). One thing by its id, or everything about one person by theirs.
 */
export async function erase(ctx: Ctx, accountId: string, body: z.infer<typeof forget.body>) {
  if (body.id) {
    const { id } = body;
    const forgotten =
      (await ctx.em.nativeDelete(DocumentEntity, { id, accountId })) +
      (await ctx.em.nativeDelete(MemoryEntity, { id, accountId })) +
      (await ctx.em.nativeDelete(AnswerEntity, { id, accountId }));
    return { forgotten };
  }
  // The route's schema sends exactly one; never delete a whole account's memories on a missing id.
  if (!body.subjectId) return { forgotten: 0 };
  const { subjectId } = body;
  return { forgotten: await ctx.em.nativeDelete(MemoryEntity, { accountId, subjectId }) };
}
