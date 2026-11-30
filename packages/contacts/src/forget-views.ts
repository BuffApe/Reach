import { privacySettings } from '@buffcore/modules/privacy';
import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { type Contact, ContactEntity, TagEntity } from './entity.ts';
import { holdOf, holdsOf, readyCopies } from './forget.ts';
import type { privacyFind, privacyPerson } from './forget-contract.ts';
import type { Forget } from './forget-entity.ts';
import { ForgetEntity } from './forget-entity.ts';
import { resolve } from './people.ts';
import type { Caller } from './roles.ts';
import { suggestionsOf } from './views.ts';

const holdDays = (ctx: Ctx) => privacySettings(ctx.app).holdDays;

/** A person as the privacy screens name them: by name, else by their primary email. */
async function named(ctx: Ctx, people: readonly Contact[]) {
  const found = await suggestionsOf(ctx, people);
  return found.map((one) => ({ ...one, name: one.name || one.email || one.phone || '' }));
}

/** One forget as the API shows it: who asked, where it stands and, for a kept person, who. */
export async function forgetsOf(ctx: Ctx, rows: readonly Forget[]) {
  const ids = rows.flatMap((row) => row.contactId ?? []);
  const people = ids.length ? await ctx.em.find(ContactEntity, { id: { $in: ids } }) : [];
  const known = new Map((await named(ctx, people)).map((one) => [one.id, one]));
  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    askedBy: row.askedBy,
    askedAt: row.askedAt.toISOString(),
    holdUntil: row.holdUntil.toISOString(),
    endedAt: row.endedAt?.toISOString() ?? null,
    removed: row.removed ?? null,
    copies: row.copies,
    person: row.contactId ? (known.get(row.contactId) ?? null) : null,
  }));
}

/** The workspace's forgets, newest first. */
export async function listForgets(ctx: Ctx, caller: Caller) {
  const rows = await ctx.em.find(
    ForgetEntity,
    { accountId: caller.accountId },
    { orderBy: { askedAt: 'desc', id: 'desc' } },
  );
  return { items: await forgetsOf(ctx, rows), holdDays: holdDays(ctx) };
}

/** Up to this many people found at once: a name or an address narrows it. */
const FOUND = 20;

/** People by a name or an address, for the Owner; none for nothing typed. Merged-away records are not people. */
export async function findForPrivacy(
  ctx: Ctx,
  caller: Caller,
  query: z.infer<typeof privacyFind.query>,
) {
  if (!query.q) return { items: [] };
  const ids = await ctx.em.execute<{ id: string }[]>(
    `select c.id from contacts_contact c
      where c.account_id = ? and c.merged_into_id is null
        and (position(lower(?) in lower(c.full_name)) > 0
             or exists (select 1 from contacts_address a where a.contact_id = c.id
                         and position(lower(?) in lower(a.address_text)) > 0))
      order by c.full_name asc, c.id asc limit ?`,
    [caller.accountId, query.q, query.q, FOUND],
  );
  const people = ids.length
    ? await ctx.em.find(ContactEntity, { id: { $in: ids.map((row) => row.id) } })
    : [];
  const order = new Map(ids.map((row, at) => [row.id, at]));
  const items = await named(ctx, people);
  return {
    items: items.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)),
  };
}

/** What Reach holds about one person, and where a forget of them stands. */
export async function personForPrivacy(
  ctx: Ctx,
  caller: Caller,
  id: z.infer<typeof privacyPerson.params>['id'],
): Promise<z.infer<typeof privacyPerson.response>> {
  const person = await resolve(ctx, caller.accountId, id);
  const [[who], tags, holds, forget, copies] = await Promise.all([
    named(ctx, [person]),
    ctx.em.find(TagEntity, { contactId: person.id }, { orderBy: { tag: 'asc' } }),
    holdsOf(ctx, caller.accountId, person.id),
    holdOf(ctx, caller.accountId, person.id),
    readyCopies(ctx, caller.accountId),
  ]);
  const [row] = forget ? await forgetsOf(ctx, [forget]) : [];
  return {
    person: {
      id: person.id,
      name: who?.name ?? '',
      email: who?.email ?? null,
      phone: who?.phone ?? null,
      kind: person.kind ?? null,
      tags: tags.map((one) => one.tag),
    },
    holds,
    forget: row ?? null,
    copies,
    holdDays: holdDays(ctx),
  };
}
