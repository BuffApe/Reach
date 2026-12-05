import { handle } from '@buffcore/server';
import { resolve } from './people.ts';
import { writer } from './roles.ts';
import { recordStartEvent } from './start-contract.ts';
import { recordStart } from './start-events.ts';

/**
 * Her waitlist's events (C-136): someone who confirmed a place, about a person of this workspace. The
 * person a merge folded into another is recorded as the one they became.
 */
export const startRoutes = [
  handle(recordStartEvent, async ({ body }, ctx) => {
    const caller = await writer(ctx, 'contacts.record_start');
    const person = await resolve(ctx, caller.accountId, body.personId);
    const kept = await recordStart(ctx, {
      accountId: caller.accountId,
      origin: body.origin,
      sourceId: body.source,
      name: body.name,
      personId: person.id,
      created: body.created,
      ref: body.ref,
      at: new Date(),
      properties: body.properties,
    });
    return { kept };
  }),
];
