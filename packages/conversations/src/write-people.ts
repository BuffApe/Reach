import { useAction as askPackage, type Ctx } from '@buffcore/server';
import { z } from 'zod';
import { refuse } from './roles.ts';

const found = z.object({ id: z.string().nullable() });
const made = z.object({ person: z.object({ id: z.string() }) });

/** Something typed that is an address, not a name. */
export const isAddress = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(text);

/**
 * What another package answered, or the refusal `messageKey` when it did not: it is not there, or
 * the action waits for approval. Nothing goes on an answer that never came.
 */
export function answered(answer: Awaited<ReturnType<typeof askPackage>>, messageKey: string) {
  if (!('done' in answer)) throw refuse(409, messageKey);
  return answer.done;
}

/**
 * The person in `contacts` an address is: the one who has it, else a new one made now (their kind is
 * New until they are sorted, C-115). Without `contacts` there is nobody to check, so nothing is
 * sent. The address is the one asked, never what the app said it was.
 */
export async function personOfAddress(ctx: Ctx, address: string, origin: string): Promise<string> {
  const looked = await askPackage(ctx, 'contacts.find', { query: { email: address } });
  const known = found.parse(answered(looked, 'conversations.errors.noPerson')).id;
  if (known) return known;
  const added = await askPackage(ctx, 'contacts.upsert', {
    body: { email: address, origin: { source: 'signup', detail: origin } },
  });
  return made.parse(answered(added, 'conversations.errors.noPerson')).person.id;
}
