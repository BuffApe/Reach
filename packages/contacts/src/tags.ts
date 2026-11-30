import { type Ctx, flushOrConflict } from '@buffcore/server';
import { TagEntity } from './entity.ts';
import { ensureTags } from './parts.ts';
import { resolve } from './people.ts';
import type { Caller } from './roles.ts';
import { detailOf } from './views.ts';
import { AGAIN } from './vocabulary.ts';
import { validZone } from './zone.ts';

/** Put a tag on a person; the same tag again changes nothing. */
export async function tagPerson(ctx: Ctx, caller: Caller, id: string, tag: string) {
  const contact = await resolve(ctx, caller.accountId, id);
  await ensureTags(ctx, contact, [tag]);
  await flushOrConflict(ctx.em, AGAIN);
  return { person: await detailOf(ctx, contact) };
}

/** Change a person's name or time zone; a time zone given this way is as good as one from a file. */
export async function updatePerson(
  ctx: Ctx,
  caller: Caller,
  id: string,
  body: { name?: string | undefined; zone?: string | undefined },
) {
  const contact = await resolve(ctx, caller.accountId, id);
  if (body.name !== undefined) contact.fullName = body.name;
  if (body.zone !== undefined) {
    // The body's schema has checked it is a zone; `Intl` gives its own spelling.
    contact.zone = validZone(body.zone) as string;
    contact.zoneFrom = 'file';
  }
  await flushOrConflict(ctx.em, AGAIN);
  return { person: await detailOf(ctx, contact) };
}

/** Take a tag off a person; one they do not have changes nothing. */
export async function untagPerson(ctx: Ctx, caller: Caller, id: string, tag: string) {
  const contact = await resolve(ctx, caller.accountId, id);
  await ctx.em.nativeDelete(TagEntity, { contactId: contact.id, tag });
  return { person: await detailOf(ctx, contact) };
}
