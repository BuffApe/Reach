import { type Ctx, flushOrConflict } from '@buffcore/server';
import type { z } from 'zod';
import type { getKinds, suggestKind } from './kind-contract.ts';
import { resolve, resolveOrNull } from './people.ts';
import type { Caller } from './roles.ts';
import { detailOf } from './views.ts';
import { AGAIN, KINDS_ASKED_MAX, type Kind } from './vocabulary.ts';

const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Say what a person is, or that they are New again (null). A kind only sorts: consent, addresses and
 * everything else stay as they were. What Reach suggested is kept, so going back to New brings it back.
 */
export async function setKind(ctx: Ctx, caller: Caller, id: string, kind: Kind | null) {
  const contact = await resolve(ctx, caller.accountId, id);
  contact.kind = kind;
  await flushOrConflict(ctx.em, AGAIN);
  return { person: await detailOf(ctx, contact) };
}

/**
 * Keep what Reach thinks a person is, for a member to take or throw away. It never sets the kind:
 * someone a member has already sorted is left as they are.
 */
export async function suggestFor(
  ctx: Ctx,
  caller: Caller,
  id: string,
  body: z.infer<typeof suggestKind.body>,
) {
  const contact = await resolve(ctx, caller.accountId, id);
  if (!contact.kind) {
    contact.suggestedKind = body.kind;
    contact.suggestedWhy = body.why;
    contact.suggestedAt = new Date();
    await flushOrConflict(ctx.em, AGAIN);
  }
  return { person: await detailOf(ctx, contact) };
}

/** Throw away what Reach suggested; a person it said nothing about changes nothing. */
export async function dismissFor(ctx: Ctx, caller: Caller, id: string) {
  const contact = await resolve(ctx, caller.accountId, id);
  contact.suggestedKind = null;
  contact.suggestedWhy = '';
  contact.suggestedAt = null;
  await flushOrConflict(ctx.em, AGAIN);
  return { person: await detailOf(ctx, contact) };
}

/** What each of these people is, under the ID that was asked; a person merged away answers as the one they became. */
export async function kindsOf(ctx: Ctx, caller: Caller, query: z.infer<typeof getKinds.query>) {
  const ids = [...new Set(query.ids.split(',').map((id) => id.trim()))]
    .filter((id) => IS_ID.test(id))
    .slice(0, KINDS_ASKED_MAX);
  const found = await Promise.all(
    ids.map(async (id) => [id, await resolveOrNull(ctx, caller.accountId, id)] as const),
  );
  return {
    items: found.flatMap(([id, contact]) => (contact ? [{ id, kind: contact.kind ?? null }] : [])),
  };
}
