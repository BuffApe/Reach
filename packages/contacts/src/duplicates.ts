import type { Ctx } from '@buffcore/server';
import { ContactEntity } from './entity.ts';
import { suggestionsOf } from './views.ts';
import type { Channel } from './vocabulary.ts';

/** Most pairs one read gives: more than anyone merges in one sitting. */
const LIMIT = 100;

/**
 * Pairs of people who may be the same person: two records that hold the same normalized email
 * address or phone number, however each was written. Merged-away records are not among them. With a
 * person given, only the pairs they are in. Email comes before phone when a pair shares both.
 */
export async function duplicatesOf(ctx: Ctx, accountId: string, contactId?: string) {
  const pairs = await ctx.em.execute<{ a_id: string; b_id: string; via: Channel }[]>(
    `select a.contact_id as a_id, b.contact_id as b_id, min(a.channel) as via
       from contacts_address a
       join contacts_address b on b.account_id = a.account_id and b.channel = a.channel
        and b.normal_address = a.normal_address and b.contact_id > a.contact_id
       join contacts_contact ca on ca.id = a.contact_id and ca.merged_into_id is null
       join contacts_contact cb on cb.id = b.contact_id and cb.merged_into_id is null
      where a.account_id = ? ${contactId ? 'and (a.contact_id = ? or b.contact_id = ?)' : ''}
      group by a.contact_id, b.contact_id
      order by a.contact_id asc, b.contact_id asc
      limit ?`,
    [accountId, ...(contactId ? [contactId, contactId] : []), LIMIT],
  );
  if (pairs.length === 0) return [];
  const ids = [...new Set(pairs.flatMap((pair) => [pair.a_id, pair.b_id]))];
  const contacts = await ctx.em.find(ContactEntity, { id: { $in: ids } });
  const named = new Map(
    (await suggestionsOf(ctx, contacts)).map((suggestion) => [suggestion.id, suggestion]),
  );
  return pairs.flatMap((pair) => {
    const first = named.get(pair.a_id);
    const second = named.get(pair.b_id);
    return first && second ? [{ first, second, by: pair.via }] : [];
  });
}
