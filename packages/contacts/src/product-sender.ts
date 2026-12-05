import type { Ctx } from '@buffcore/server';
import { EventSourceEntity } from './entity.ts';
import { hashOf } from './event-source.ts';
import { upsertPerson } from './people.ts';

/** The hook `flows` asks when her product sends one email with its key (C-137). */
export const PRODUCT_SENDER = 'flows.product_sender';

/** What `flows` asks: whose key it is, and, once the send is checked, who it goes to. */
export interface ProductSendAsk {
  key: string;
  to?: { email: string; name?: string | undefined };
}

/** Whose key it is (the workspace, the key, who made it) and, when asked, the person it goes to. */
export interface ProductSender {
  accountId: string;
  sourceId: string;
  createdBy: string | null;
  person?: { id: string; created: boolean };
}

/**
 * Her product's send (C-137), answered for `flows`: a key that works now says whose it is; a wrong or
 * stopped one says nothing, so the send is refused. With `to`, the person is matched by email or
 * added through the same path as every other way in, from her product, and never with a yes: an email
 * her product sends is a receipt, a code or a reset, which needs none.
 */
export async function answerProductSend(
  ctx: Ctx,
  ask: ProductSendAsk,
): Promise<ProductSender | undefined> {
  const source = await ctx.em.findOne(EventSourceEntity, { keyHash: hashOf(ask.key) });
  if (source?.status !== 'active') return undefined;
  const found = {
    accountId: source.accountId,
    sourceId: source.id,
    createdBy: source.createdBy ?? null,
  };
  if (!ask.to) return found;
  const { person, created } = await upsertPerson(
    ctx,
    { accountId: source.accountId, userId: '', role: 'owner' },
    {
      email: ask.to.email,
      ...(ask.to.name ? { name: ask.to.name } : {}),
      tags: [],
      origin: { source: 'events', detail: source.name, at: new Date().toISOString() },
    },
  );
  return { ...found, person: { id: person.id, created } };
}

export const answeringSends = { to: PRODUCT_SENDER, answer: answerProductSend };
