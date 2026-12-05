import { type Ctx, isAppError } from '@buffcore/server';
import { want } from './flow-step.ts';
import { type Waitlist, type WaitlistEntry, WaitlistEntryEntity } from './waitlist-entity.ts';
import { ownerContext } from './waitlist-store.ts';

/** The event a confirmed place records (C-136), and where it comes from. */
export const WAITLIST_JOINED = 'waitlist_joined';

/** Words on one line, as an event's fact and a first name are kept. */
export const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

/**
 * Someone confirmed their place (C-136): they are a person in her list at once, added or matched by their
 * email with the waitlist as where they came from, and `waitlist_joined` is recorded with their place,
 * the waitlist's name and who referred them (a first name only, never an address), so the flows that are
 * on for it start on the worker like an event her product sent. Without `contacts`, or for an address
 * someone asked to be forgotten, their place stands and nothing more happens.
 */
export async function recordJoined(ctx: Ctx, list: Waitlist, row: WaitlistEntry) {
  const owner = await ownerContext(ctx, row.accountId);
  if (!owner) return;
  try {
    const added = await want<{ person: { id: string }; created: boolean }>(
      owner,
      'contacts.upsert',
      {
        body: {
          email: row.email,
          ...(row.firstName ? { name: row.firstName } : {}),
          origin: { source: 'waitlist', detail: list.product },
        },
      },
    );
    if (!('done' in added)) return;
    row.personId = added.done.person.id;
    const referrer = row.referrerId
      ? await ctx.em.findOne(WaitlistEntryEntity, { id: row.referrerId, accountId: row.accountId })
      : null;
    await want(owner, 'contacts.record_start', {
      body: {
        name: WAITLIST_JOINED,
        origin: 'waitlist',
        source: list.id,
        ref: `waitlist:${row.id}`,
        personId: added.done.person.id,
        created: added.done.created,
        properties: {
          ...(row.position ? { position: row.position } : {}),
          waitlist: oneLine(list.product).slice(0, 200),
          ...(referrer?.firstName ? { referred_by: referrer.firstName } : {}),
        },
      },
    });
  } catch (error) {
    if (!isAppError(error) || error.status >= 500) throw error;
  }
}
