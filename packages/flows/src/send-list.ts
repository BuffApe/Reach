import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { defaultLine } from './default-line.ts';
import { businessName } from './flow-business.ts';
import type { Line } from './flow-line.ts';
import { want } from './flow-step.ts';
import { gateWhy, stepText } from './flow-views.ts';
import type { StepReason } from './flow-vocabulary.ts';
import { dataFacts } from './run-data.ts';
import type { listProductSends, productSend } from './send-contract.ts';
import { type SendRequest, SendRequestEntity } from './send-entity.ts';
import { DAY_PASSED } from './send-vocabulary.ts';
import { TemplateEntity, TemplateVersionEntity } from './template-entity.ts';
import { fill, knownFrom, personFields } from './template-page.ts';

/** The gate's reasons that wait for her balance: the way to add money goes with them. */
const MONEY = ['costShort', 'costZero'];

/**
 * Why a request waits or did not go, in the language of the call; nothing when it is queued or sent. One
 * that waited a day says so, with the gate's reason it waited for, if there was one (C-142).
 */
export function whyOf(ctx: Ctx, row: SendRequest) {
  if (row.reason === DAY_PASSED) {
    return ctx.t('flows.send.dayPassed', { why: gateWhy(ctx, row.detail ?? {}) });
  }
  return row.reason ? stepText(ctx, row.reason as StepReason, row.detail ?? {}) : '';
}

interface Person {
  name: string | null;
  email: string | null;
}

/** Each person by ID, asked of `contacts` by key once each; none for one it can't say (forgotten). */
async function peopleOf(ctx: Ctx, ids: readonly string[]) {
  const people = new Map<string, Person>();
  for (const id of new Set(ids)) {
    const found = await want<Person & { id: string | null }>(ctx, 'contacts.find', {
      query: { id },
    });
    if ('done' in found && found.done.id) people.set(id, found.done);
  }
  return people;
}

/** The address each template sends from: the line it names, else the workspace's own email line. */
async function addressesOf(ctx: Ctx, templates: readonly { id: string; lineId?: string | null }[]) {
  const listed = await want<{ items: Line[] }>(ctx, 'channels.list_lines', {
    query: { limit: 100 },
  });
  const lines =
    'done' in listed
      ? listed.done.items.filter((one) => one.kind === 'email' && one.status === 'active')
      : [];
  const fallback = defaultLine(lines)?.address ?? '';
  return new Map(
    templates.map((one) => [
      one.id,
      lines.find((line) => line.id === one.lineId)?.address ?? fallback,
    ]),
  );
}

/**
 * Her product's sends (C-137), newest first, one person's or everyone's, or one template's (C-144): each
 * with its template's name, who it went to, the address it went from, its subject and words filled as
 * they went from the version it used, and the data the call carried.
 */
export async function productSends(
  ctx: Ctx,
  accountId: string,
  query: z.infer<typeof listProductSends.query>,
): Promise<z.infer<typeof productSend>[]> {
  const rows = await ctx.em.find(
    SendRequestEntity,
    {
      accountId,
      ...(query.person ? { personId: query.person } : {}),
      ...(query.template ? { templateId: query.template } : {}),
    },
    { orderBy: { createdAt: 'desc', id: 'desc' }, limit: query.limit },
  );
  if (rows.length === 0) return [];
  const ids = [...new Set(rows.map((row) => row.templateId))];
  const templates = await ctx.em.find(TemplateEntity, { accountId, id: { $in: ids } });
  const versions = await ctx.em.find(TemplateVersionEntity, {
    $or: rows.map((row) => ({ templateId: row.templateId, number: row.version })),
  });
  const people = await peopleOf(
    ctx,
    rows.map((row) => row.personId),
  );
  const product = await businessName(ctx);
  const from = await addressesOf(ctx, templates);
  return rows.map((row) => {
    const person = people.get(row.personId);
    const version = versions.find(
      (v) => v.templateId === row.templateId && v.number === row.version,
    );
    const known = knownFrom({
      data: dataFacts(row.data),
      person: personFields(person ?? {}),
      product,
    });
    const filled = (text: string) => fill(text, known, version?.fallbacks ?? {});
    return {
      id: row.id,
      personId: row.personId,
      template: {
        id: row.templateId,
        name: templates.find((t) => t.id === row.templateId)?.name ?? '',
      },
      to: person ? person.name || person.email : null,
      from: from.get(row.templateId) ?? '',
      subject: filled(version?.subject ?? ''),
      body: filled(version?.body ?? ''),
      status: row.status,
      why: whyOf(ctx, row),
      balance: row.status === 'held' && MONEY.includes(row.detail?.why ?? ''),
      messageId: row.messageId ?? null,
      data: dataFacts(row.data),
      at: (row.sentAt ?? row.createdAt).toISOString(),
    };
  });
}
