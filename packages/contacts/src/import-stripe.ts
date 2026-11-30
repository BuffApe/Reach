import type { Ctx } from '@buffcore/server';
import { normalizeEmail } from './address.ts';
import type { ImportJob } from './entity.ts';
import type { FilePerson } from './import-people.ts';

/** The columns of a Stripe import: Stripe's customers are read as rows of a name and an email. */
export const STRIPE_HEADERS = ['Name', 'Email'];
export const STRIPE_MAPPING = ['name', 'email'] as const;

/**
 * How many of these people were in her list before the import was made, matched by email: their
 * records only get Stripe's details, and what they agreed to stays as it is. Someone the import
 * itself brought in is not counted, so the figure holds before and after it runs.
 */
export async function alreadyIn(ctx: Ctx, job: ImportJob, people: readonly FilePerson[]) {
  const emails = [...new Set(people.flatMap((person) => person.emails.map(normalizeEmail)))].map(
    (found) => found.normal,
  );
  if (emails.length === 0) return 0;
  const rows = await ctx.em.execute<{ normal_address: string }[]>(
    `select distinct a.normal_address from contacts_address a
       join contacts_contact c on c.id = a.contact_id
      where c.account_id = ? and c.merged_into_id is null and c.created_at < ?
        and a.channel = 'email' and a.normal_address in (${emails.map(() => '?').join(', ')})`,
    [job.accountId, job.createdAt, ...emails],
  );
  const held = new Set(rows.map((row) => row.normal_address));
  return people.filter((person) =>
    person.emails.some((email) => held.has(normalizeEmail(email).normal)),
  ).length;
}
