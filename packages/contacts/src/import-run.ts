import { type Ctx, flushOrConflict, type JobDef } from '@buffcore/server';
import { z } from 'zod';
import { normalizeEmail, normalizePhone } from './address.ts';
import { standingOf, standingsOf } from './consent.ts';
import { ImportJobEntity, ImportRowEntity } from './entity.ts';
import { type Brought, writeAnswer, writeStarters } from './import-consent.ts';
import { type FilePerson, peopleOf } from './import-people.ts';
import { readRows } from './imports.ts';
import { anyKept } from './kept.ts';
import { ensureAddresses } from './parts.ts';
import { resolve, upsertPerson } from './people.ts';
import { AGAIN, IMPORT_JOB } from './vocabulary.ts';

const payload = z.object({ id: z.string() });

/** What the file says about a person, or what she says for the ones who left it blank; nothing otherwise. */
function broughtFor(
  person: FilePerson,
  answer: string | null,
  note: string,
  file: string,
  now: Date,
): Brought | null {
  if (person.said !== 'unknown') {
    return { state: person.said, source: 'import', evidence: file, at: now };
  }
  // Only her yes says yes for someone who did not: the file's silence is "not yet".
  return answer === 'yes'
    ? { state: 'agreed', source: 'owner', evidence: note || file, at: now }
    : null;
}

/**
 * Bring an import's people in (on the worker). Each person in the file becomes one contact through
 * `upsertPerson`: people who share an address are one, and someone already in the list gets what is
 * new. What was said about email is written as new history, never over a stop. It runs again safely:
 * a finished import does nothing, and every write finds what it wrote.
 */
export async function runImport(ctx: Ctx, id: string) {
  const job = await ctx.em.findOne(ImportJobEntity, { id });
  if (job?.status !== 'running') return;
  const { accountId } = job;
  const rows = await ctx.em.find(ImportRowEntity, { jobId: job.id });
  const byRow = new Map(rows.map((row) => [row.rowNumber, row]));
  const now = new Date();
  const read = readRows(job, rows, now);
  for (const row of read) {
    const stored = byRow.get(row.row);
    if (stored) stored.problem = row.problem;
  }
  const caller = { accountId, userId: '', role: 'owner' } as const;
  let agreed = 0;
  let waiting = 0;
  for (const person of peopleOf(read)) {
    // Someone who was forgotten is not brought back by a file (C-042): their rows stay unmatched.
    const addresses = [
      ...person.emails.map(normalizeEmail),
      ...person.phones.flatMap((phone) => normalizePhone(phone) ?? []),
    ];
    if (await anyKept(ctx, accountId, addresses)) continue;
    const { person: made } = await upsertPerson(ctx, caller, {
      name: person.name || undefined,
      email: person.emails[0],
      phone: person.phones[0],
      tags: [job.tag],
      kind: person.kind ?? undefined,
      origin: {
        source: job.source,
        detail: job.fileName,
        at: (person.signedUp ?? now).toISOString(),
      },
    });
    // The file's other addresses for the same person.
    const more = [
      ...person.emails.slice(1).map(normalizeEmail),
      ...person.phones.slice(1).flatMap((phone) => normalizePhone(phone) ?? []),
    ];
    const contact = await resolve(ctx, accountId, made.id);
    if (more.length > 0) await ensureAddresses(ctx, contact, more);
    const held = (await standingsOf(ctx, accountId, [made.id])).get(made.id);
    // Stripe says nothing about email. Someone who was in her list before keeps what they agreed to,
    // and her yes is for the people new to it: theirs are the answers counted (as the review does).
    const carried = job.source === 'stripe' && contact.createdAt < job.createdAt;
    const brought = carried
      ? null
      : broughtFor(person, job.answer ?? null, job.whereNote, job.fileName, now);
    const written = brought ? writeAnswer(ctx, accountId, made.id, held, brought) : [];
    // The file's one question about email also answers the newsletter and product updates.
    if (brought) await writeStarters(ctx, accountId, made.id, written, brought);
    const email =
      written.find((row) => row.channel === 'email')?.state ?? standingOf(held, 'email');
    if (!carried && email === 'agreed') agreed += 1;
    else if (!carried && email === 'unknown') waiting += 1;
    for (const row of person.rows) {
      const stored = byRow.get(row.row);
      if (stored) stored.contactId = made.id;
    }
    await flushOrConflict(ctx.em, AGAIN);
  }
  job.agreed = agreed;
  job.waiting = waiting;
  job.status = 'done';
  job.doneAt = now;
  await flushOrConflict(ctx.em, AGAIN);
}

/** The import's job, declared once: the worker runs it for each import she starts. */
export const importJob: JobDef = {
  name: IMPORT_JOB,
  run: async (given, ctx) => runImport(ctx, payload.parse(given).id),
};
