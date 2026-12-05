import { type Ctx, flushOrConflict } from '@buffcore/server';
import { EventEntity } from './entity.ts';
import { onEventTaken } from './event-hook.ts';
import { AGAIN, type EventOrigin } from './vocabulary.ts';

/** An event that comes from Stripe or her waitlist (C-136), about a person already added or matched. */
export interface StartEvent {
  accountId: string;
  origin: Exclude<EventOrigin, 'product'>;
  /** Her Stripe connection, or her waitlist: where it came from, as her product's key is for hers. */
  sourceId: string;
  name: string;
  personId: string;
  created: boolean;
  /** What makes it one: the same ref twice from one source is kept once. */
  ref: string;
  at: Date;
  properties: Record<string, string | number | boolean>;
}

/**
 * Record an event from Stripe or her waitlist and hand it on to whoever listens (`flows` starts the flows
 * that are on for it, on the worker), in the caller's write. One already kept with this ref is not kept
 * again and starts nothing: answers whether it was new.
 */
export async function recordStart(ctx: Ctx, event: StartEvent): Promise<boolean> {
  const { accountId, sourceId, ref } = event;
  if (await ctx.em.findOne(EventEntity, { accountId, sourceId, ref }, { fields: ['id'] })) {
    return false;
  }
  const row = ctx.em.create(EventEntity, {
    accountId,
    sourceId: event.sourceId,
    name: event.name,
    contactId: event.personId,
    said: null,
    props: event.properties,
    test: false,
    at: event.at,
    createdAt: new Date(),
    origin: event.origin,
    ref,
  });
  await flushOrConflict(ctx.em, AGAIN);
  await onEventTaken.call(ctx.app, ctx, {
    accountId,
    name: event.name,
    personId: event.personId,
    created: event.created,
    eventId: row.id,
    at: event.at,
    properties: event.properties,
    origin: event.origin,
  });
  // What the listeners wrote (`flows`'s row for its worker) is kept with it.
  await ctx.em.flush();
  return true;
}
