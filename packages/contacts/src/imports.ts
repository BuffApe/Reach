import { type Ctx, enqueue, flushOrConflict, notFound } from '@buffcore/server';
import type { z } from 'zod';
import { type ImportJob, ImportJobEntity, type ImportRow, ImportRowEntity } from './entity.ts';
import type { createImport, importView, matchColumn, startImport } from './import-contract.ts';
import { guessFields, readSheet } from './import-file.ts';
import { peopleOf, type ReadRow, readRow } from './import-people.ts';
import { alreadyIn, STRIPE_HEADERS, STRIPE_MAPPING } from './import-stripe.ts';
import { type Caller, refuse } from './roles.ts';
import { customersOf } from './stripe-connect.ts';
import {
  AGAIN,
  IMPORT_JOB,
  IMPORT_MAX_ROWS,
  type ImportField,
  SPREADSHEET_TAG,
  STRIPE_NAME,
  STRIPE_TAG,
} from './vocabulary.ts';

type View = z.infer<typeof importView>;

/** The columns' names and what each means, as the job keeps them. */
const headersOf = (job: ImportJob) => job.headers as string[];
export const mappingOf = (job: ImportJob) => job.mapping as ImportField[];

/** The job's rows as they were read, with what each column means now. */
export const readRows = (job: ImportJob, rows: readonly ImportRow[], now = new Date()): ReadRow[] =>
  rows.map((row) => readRow(row.cells as string[], row.rowNumber, mappingOf(job), now));

/** One of the caller's imports with its rows, or not found. */
async function find(ctx: Ctx, caller: Caller, id: string) {
  const job = await ctx.em.findOne(ImportJobEntity, { id, accountId: caller.accountId });
  if (!job) throw notFound();
  const rows = await ctx.em.find(
    ImportRowEntity,
    { jobId: job.id },
    { orderBy: { rowNumber: 'asc' } },
  );
  return { job, rows };
}

/**
 * The import as the screens show it: the columns, what it would do, and what it did. From Stripe,
 * `already` of its people were in her list, so only the rest are new: they are the ones it asks
 * about, since Stripe says nothing about email and the others keep what they agreed to.
 */
export function viewOf(job: ImportJob, rows: readonly ImportRow[], already = 0): View {
  const mapping = mappingOf(job);
  const read = readRows(job, rows);
  const people = peopleOf(read);
  const usable = read.filter((row) => row.problem === null).length;
  const fresh = people.length - already;
  // A Stripe customer is named as Stripe names them: the first cell of their row.
  const named = new Map(rows.map((row) => [row.rowNumber, (row.cells as string[])[0] as string]));
  return {
    id: job.id,
    source: job.source,
    file: job.fileName,
    status: job.status,
    columns: headersOf(job).map((header, i) => ({
      header,
      sample: rows.map((row) => (row.cells as string[])[i] ?? '').find((cell) => cell !== '') ?? '',
      field: mapping[i] ?? 'none',
    })),
    emailFound: mapping.includes('email'),
    tag: job.tag,
    review: {
      rows: rows.length,
      people: fresh,
      merged: usable - fresh,
      unusable: read.flatMap((row) =>
        row.problem
          ? [
              {
                row: row.row,
                reason: row.problem,
                ...(job.source === 'stripe' ? { name: named.get(row.row) } : {}),
              },
            ]
          : [],
      ),
      // Stripe says nothing about email, so none of its people said yes, and only the new ones are asked.
      said: people.filter((person) => person.said === 'agreed').length,
      blank: people.filter((person) => person.said === 'unknown').length - already,
    },
    answer: job.answer ?? null,
    where: job.whereNote,
    result: job.status === 'done' ? { agreed: job.agreed, waiting: job.waiting } : null,
  };
}

/** Read the file she dropped in and keep it with a guess at its columns. Nobody is added yet. */
export async function openImport(
  ctx: Ctx,
  caller: Caller,
  body: z.infer<typeof createImport.body>,
) {
  const sheet = readSheet(body.text);
  if (sheet.headers.length === 0 || sheet.rows.length === 0)
    throw refuse(400, 'contacts.errors.importEmpty');
  if (sheet.rows.length > IMPORT_MAX_ROWS) throw refuse(400, 'contacts.errors.importBig');
  return startJob(ctx, caller, {
    source: 'spreadsheet',
    fileName: body.file,
    headers: sheet.headers,
    mapping: guessFields(sheet),
    tag: SPREADSHEET_TAG,
    cells: sheet.rows,
  });
}

/**
 * Read her customers from Stripe, with the connection she made, as rows of a name and an email, and
 * keep them. Nobody is added yet: the review comes first, every time, however often she reads.
 */
export async function openStripe(ctx: Ctx, caller: Caller) {
  const customers = await customersOf(ctx, caller, IMPORT_MAX_ROWS);
  return startJob(ctx, caller, {
    source: 'stripe',
    fileName: STRIPE_NAME,
    headers: STRIPE_HEADERS,
    mapping: [...STRIPE_MAPPING],
    tag: STRIPE_TAG,
    cells: customers.map((customer) => [customer.name, customer.email ?? '']),
  });
}

/** Keep an import and its rows, matching its columns, and answer what it would do. */
async function startJob(
  ctx: Ctx,
  caller: Caller,
  made: {
    source: ImportJob['source'];
    fileName: string;
    headers: string[];
    mapping: ImportField[];
    tag: string;
    cells: string[][];
  },
) {
  const { cells, ...job } = made;
  const kept = ctx.em.create(ImportJobEntity, {
    ...job,
    accountId: caller.accountId,
    status: 'matching',
    answer: null,
    whereNote: '',
    agreed: 0,
    waiting: 0,
    createdAt: new Date(),
    doneAt: null,
  });
  const rows = cells.map((row, i) =>
    ctx.em.create(ImportRowEntity, {
      accountId: caller.accountId,
      jobId: kept.id,
      // Row 1 is the line naming the columns, as a spreadsheet numbers it.
      rowNumber: i + 2,
      cells: row,
      contactId: null,
      problem: null,
    }),
  );
  await flushOrConflict(ctx.em, AGAIN);
  return { import: await viewIn(ctx, kept, rows) };
}

/** The import's view; from Stripe it first counts who was already in her list. */
async function viewIn(ctx: Ctx, job: ImportJob, rows: readonly ImportRow[]) {
  if (job.source !== 'stripe') return viewOf(job, rows);
  return viewOf(job, rows, await alreadyIn(ctx, job, peopleOf(readRows(job, rows))));
}

export async function readImport(ctx: Ctx, caller: Caller, id: string) {
  const { job, rows } = await find(ctx, caller, id);
  return { import: await viewIn(ctx, job, rows) };
}

/** Say what one column means. A meaning belongs to one column: giving it to this one frees it from another. */
export async function matchOne(
  ctx: Ctx,
  caller: Caller,
  id: string,
  body: z.infer<typeof matchColumn.body>,
) {
  const { job, rows } = await find(ctx, caller, id);
  if (job.status !== 'matching') throw refuse(409, 'contacts.errors.importStarted');
  const at = headersOf(job).indexOf(body.header);
  if (at < 0) throw refuse(400, 'contacts.errors.importColumn');
  job.mapping = mappingOf(job).map((field, i) =>
    i === at ? body.field : field === body.field && body.field !== 'none' ? 'none' : field,
  );
  await flushOrConflict(ctx.em, AGAIN);
  return { import: await viewIn(ctx, job, rows) };
}

/** Approve the review: from here the worker brings the people in. */
export async function startOne(
  ctx: Ctx,
  caller: Caller,
  id: string,
  body: z.infer<typeof startImport.body>,
) {
  const { job, rows } = await find(ctx, caller, id);
  if (job.status !== 'matching') throw refuse(409, 'contacts.errors.importStarted');
  if (!mappingOf(job).includes('email')) throw refuse(400, 'contacts.errors.importNoEmail');
  if (peopleOf(readRows(job, rows)).length === 0) throw refuse(400, 'contacts.errors.importNobody');
  job.status = 'running';
  job.answer = body.answer;
  job.whereNote = body.where;
  await enqueue(ctx, IMPORT_JOB, { id: job.id }, { key: job.id });
  await flushOrConflict(ctx.em, AGAIN);
  return { import: await viewIn(ctx, job, rows) };
}
