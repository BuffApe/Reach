import { type Ctx, flushOrConflict, notFound, pageOf } from '@buffcore/server';
import type { z } from 'zod';
import { type Normalized, normalizeEmail, normalizePhone } from './address.ts';
import type { audience, find, getPerson, upsert } from './contract.ts';
import { duplicatesOf } from './duplicates.ts';
import { type Contact, ContactEntity, TagEntity } from './entity.ts';
import { anyKept } from './kept.ts';
import { ensureAddresses, ensureTags } from './parts.ts';
import { pendingUndo } from './pending.ts';
import { type Caller, refuse } from './roles.ts';
import { sendableIds } from './topic-consent.ts';
import { personTopics } from './topic-views.ts';
import { isLiveTopic } from './topics.ts';
import { detailOf, rowsOf, suggestionsOf } from './views.ts';
import { AGAIN, CUSTOMER_FROM, KINDS_OR_NEW, type OriginSource } from './vocabulary.ts';
import { betterZone, businessZone, zoneFor } from './zone.ts';

const isCustomerFrom = (source: OriginSource) =>
  (CUSTOMER_FROM as readonly string[]).includes(source);

/** How far a merged person is followed to the one they became: far more than anyone merges. */
const CHAIN = 20;
/** The person, or the one they were merged into, or null. */
export async function resolveOrNull(ctx: Ctx, accountId: string, id: string) {
  let current = await ctx.em.findOne(ContactEntity, { id, accountId });
  for (let step = 0; current?.mergedIntoId && step < CHAIN; step += 1) {
    current = await ctx.em.findOne(ContactEntity, { id: current.mergedIntoId, accountId });
  }
  return current && !current.mergedIntoId ? current : null;
}

/** The person, or the one they were merged into; not found when there is neither. */
export async function resolve(ctx: Ctx, accountId: string, id: string) {
  const found = await resolveOrNull(ctx, accountId, id);
  if (!found) throw notFound();
  return found;
}

/** The people who hold any of these addresses, oldest first: merged-away records are not among them. */
export async function holding(ctx: Ctx, accountId: string, found: readonly Normalized[]) {
  if (found.length === 0) return [];
  const same = found.map(() => '(a.channel = ? and a.normal_address = ?)').join(' or ');
  const rows = await ctx.em.execute<{ id: string }[]>(
    `select distinct c.id from contacts_contact c
       join contacts_address a on a.contact_id = c.id
      where c.account_id = ? and c.merged_into_id is null and (${same})
      order by c.id asc`,
    [accountId, ...found.flatMap((address) => [address.channel, address.normal])],
  );
  return rows.length
    ? ctx.em.find(
        ContactEntity,
        { id: { $in: rows.map((row) => row.id) } },
        { orderBy: { id: 'asc' } },
      )
    : [];
}

/** What a search and a tag keep, as SQL: the people who are not merged away, and match both. */
function wanted(
  accountId: string,
  query: z.infer<typeof audience.query>,
  /** Only these people (who may be sent to), when a channel was asked for. */
  only: readonly string[] | null,
) {
  // Someone whose forget waits out its hold (C-042) is out of People at once.
  const sql = ['c.account_id = ?', 'c.merged_into_id is null', 'c.forget_at is null'];
  const params: unknown[] = [accountId];
  if (only) {
    sql.push(`c.id in (${only.map(() => '?').join(', ')})`);
    params.push(...only);
  }
  if (query.q) {
    sql.push(
      `(position(lower(?) in lower(c.full_name)) > 0 or exists (select 1 from contacts_address a where a.contact_id = c.id and position(lower(?) in a.address_text) > 0))`,
    );
    params.push(query.q, query.q);
  }
  if (query.tag) {
    sql.push('exists (select 1 from contacts_tag t where t.contact_id = c.id and t.tag = ?)');
    params.push(query.tag);
  }
  // A kind, or New for the people nobody has sorted yet (C-115).
  if (query.kind === 'new') sql.push('c.kind is null');
  else if (query.kind) {
    sql.push('c.kind = ?');
    params.push(query.kind);
  }
  return { sql, params };
}

/** A page of people, newest first, and how many there are in all for the same search and tag. */
export async function pageOfPeople(
  ctx: Ctx,
  caller: Caller,
  query: z.infer<typeof audience.query>,
) {
  // With a channel: only the people who agreed to it and have not stopped (C-007). With a topic, only
  // those who also agreed to it, by email unless a channel is named (C-059); a topic that is not one
  // of hers has nobody.
  const channel = query.channel ?? (query.topic ? 'email' : undefined);
  const real = !query.topic || (await isLiveTopic(ctx, caller.accountId, query.topic));
  const only = !channel
    ? null
    : real
      ? await sendableIds(ctx, caller.accountId, channel, query.topic)
      : [];
  if (only?.length === 0) return { ...pageOf([], query.limit), total: 0 };
  const { sql, params } = wanted(caller.accountId, query, only);
  const paged = query.cursor ? [...sql, 'c.id < ?'] : sql;
  const [found, counted] = await Promise.all([
    ctx.em.execute<{ id: string }[]>(
      `select c.id from contacts_contact c where ${paged.join(' and ')} order by c.id desc limit ?`,
      [...params, ...(query.cursor ? [query.cursor] : []), query.limit + 1],
    ),
    ctx.em.execute<{ n: number }[]>(
      `select count(*)::int as n from contacts_contact c where ${sql.join(' and ')}`,
      params,
    ),
  ]);
  const rows = found.length
    ? await ctx.em.find(ContactEntity, { id: { $in: found.map((row) => row.id) } })
    : [];
  const byId = new Map(rows.map((row) => [row.id, row]));
  const ordered = found.flatMap(({ id }) => byId.get(id) ?? []);
  const items = pageOf(await rowsOf(ctx, ordered), query.limit);
  return { ...items, total: counted[0]?.n ?? 0 };
}

/** The kinds somebody here is, in the picker's order with New last: what People's chips and the inbox's menu offer. */
async function kindsInUse(ctx: Ctx, accountId: string) {
  const rows = await ctx.em.execute<{ kind: string | null }[]>(
    'select distinct kind from contacts_contact where account_id = ? and merged_into_id is null and forget_at is null',
    [accountId],
  );
  const have = new Set(rows.map((row) => row.kind ?? 'new'));
  return KINDS_OR_NEW.filter((kind) => have.has(kind));
}

/** How many people there are, every tag in use, and every kind somebody is (New last). */
export async function summarize(ctx: Ctx, caller: Caller) {
  const [counted, tags, kinds] = await Promise.all([
    ctx.em.count(ContactEntity, {
      accountId: caller.accountId,
      mergedIntoId: null,
      forgetAt: null,
    }),
    ctx.em.execute<{ tag: string }[]>(
      `select distinct t.tag from contacts_tag t join contacts_contact c on c.id = t.contact_id
        where t.account_id = ? and c.merged_into_id is null and c.forget_at is null order by t.tag asc`,
      [caller.accountId],
    ),
    kindsInUse(ctx, caller.accountId),
  ]);
  return { total: counted, tags: tags.map((row) => row.tag), kinds };
}

/** One person, with a record that may be the same person and a merge that can still be undone. */
export async function personWithHints(
  ctx: Ctx,
  caller: Caller,
  id: z.infer<typeof getPerson.params>['id'],
) {
  const contact = await resolve(ctx, caller.accountId, id);
  const [pair] = await duplicatesOf(ctx, caller.accountId, contact.id);
  const other = pair && (pair.first.id === contact.id ? pair.second : pair.first);
  return {
    person: await detailOf(ctx, contact),
    topics: await personTopics(ctx, caller.accountId, contact.id),
    mergeWith: other ?? null,
    undo: await pendingUndo(ctx, caller.accountId, contact.id),
  };
}

const NOBODY = {
  id: null,
  name: null,
  email: null,
  phone: null,
  tags: [],
  kind: null,
  zone: null,
  forgotten: false,
};

/** A person by id, email address or phone number; every field empty when nobody matches. */
export async function findPerson(ctx: Ctx, caller: Caller, query: z.infer<typeof find.query>) {
  if (!query.id && !query.email && !query.phone) throw refuse(400, 'contacts.errors.findWhat');
  const phone = query.phone ? normalizePhone(query.phone) : null;
  const given = [...(query.email ? [normalizeEmail(query.email)] : []), ...(phone ? [phone] : [])];
  const contact = query.id
    ? await resolveOrNull(ctx, caller.accountId, query.id)
    : (await holding(ctx, caller.accountId, given))[0];
  // Nobody holds it, and it is the address of someone who was forgotten: say so (C-042).
  if (!contact) return { ...NOBODY, forgotten: await anyKept(ctx, caller.accountId, given) };
  const [named] = await suggestionsOf(ctx, [contact]);
  const tags = await ctx.em.find(TagEntity, { contactId: contact.id }, { orderBy: { tag: 'asc' } });
  return {
    id: contact.id,
    name: contact.fullName || null,
    email: named?.email ?? null,
    phone: named?.phone ?? null,
    tags: tags.map((row) => row.tag),
    kind: contact.kind ?? null,
    zone: { name: contact.zone, from: contact.zoneFrom },
    forgotten: false,
    ...(contact.forgetAt ? { held: true } : {}),
  };
}

/**
 * Add a person by address, or add what is new to the one who already holds one of them. A person
 * known by their email who gives a phone now holds both: the next record with that phone is theirs.
 */
export async function upsertPerson(ctx: Ctx, caller: Caller, body: z.infer<typeof upsert.body>) {
  const given: Normalized[] = [];
  if (body.email) given.push(normalizeEmail(body.email));
  if (body.phone) {
    const phone = normalizePhone(body.phone);
    if (!phone) throw refuse(400, 'contacts.errors.badPhone');
    given.push(phone);
  }
  if (given.length === 0) throw refuse(400, 'contacts.errors.noAddress');
  // An address of someone who was forgotten is never brought back: not by a file, a form or an event (C-042).
  if (await anyKept(ctx, caller.accountId, given)) throw refuse(409, 'contacts.errors.forgotten');

  const phone = given.find((address) => address.channel === 'phone')?.normal ?? null;
  const zone = zoneFor({ given: body.zone, phone, business: businessZone(ctx) });
  const [existing] = await holding(ctx, caller.accountId, given);
  // A file's kind column or the way they came in says what they are; a member's own choice is never overwritten.
  const kind = body.kind ?? (isCustomerFrom(body.origin.source) ? 'customer' : null);
  let contact: Contact;
  if (existing) {
    contact = existing;
    if (!contact.fullName && body.name) contact.fullName = body.name;
    if (!contact.kind && kind) contact.kind = kind;
    const best = betterZone({ zone: contact.zone, from: contact.zoneFrom }, zone);
    contact.zone = best.zone;
    contact.zoneFrom = best.from;
  } else {
    contact = ctx.em.create(ContactEntity, {
      accountId: caller.accountId,
      fullName: body.name ?? '',
      originSource: body.origin.source,
      originDetail: body.origin.detail,
      originAt: body.origin.at ? new Date(body.origin.at) : new Date(),
      zone: zone.zone,
      zoneFrom: zone.from,
      kind,
      suggestedKind: null,
      suggestedWhy: '',
      suggestedAt: null,
      mergedIntoId: null,
      forgetAt: null,
      createdAt: new Date(),
    });
  }
  await ensureAddresses(ctx, contact, given);
  await ensureTags(ctx, contact, body.tags);
  await flushOrConflict(ctx.em, AGAIN);
  return { person: await detailOf(ctx, contact), created: !existing };
}
