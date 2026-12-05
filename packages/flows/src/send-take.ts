import { AppError, type Ctx, notFound } from '@buffcore/server';
import type { z } from 'zod';
import type { sendOne } from './send-contract.ts';
import { type SendRequest, SendRequestEntity } from './send-entity.ts';
import { onProductSender, type ProductSendAsk } from './send-hook.ts';
import { SAME_FOR_MS, SEND_PER_MINUTE } from './send-vocabulary.ts';
import { TemplateEntity, TemplateVersionEntity } from './template-entity.ts';
import { heldBy, knownFrom, personFields } from './template-page.ts';

type Body = z.infer<typeof sendOne.body>;

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What the route can tell at once, said as 422 with what is wrong. */
const refused = (messageKey: string, details?: Record<string, string>) =>
  new AppError({ code: 'unprocessable', status: 422, messageKey }, details);

/** Whose key it is, asked of `contacts` (`send-hook.ts`); none when it is wrong, stopped or not there. */
export const senderOf = (ctx: Ctx, ask: ProductSendAsk) => onProductSender.call(ctx.app, ctx, ask);

/** A template of the workspace's, by its ID or its name (the newest of that name). */
async function templateNamed(ctx: Ctx, accountId: string, given: string) {
  const byId = ID.test(given)
    ? await ctx.em.findOne(TemplateEntity, { id: given, accountId })
    : null;
  return (
    byId ??
    (await ctx.em.findOne(
      TemplateEntity,
      { accountId, name: given },
      { orderBy: { createdAt: 'desc', id: 'desc' } },
    ))
  );
}

/** Each key sends up to 300 a minute; a key past it waits (429). */
async function perMinute(ctx: Ctx, accountId: string, sourceId: string, now: Date) {
  const since = new Date(now.getTime() - 60_000);
  const recent = await ctx.em.count(SendRequestEntity, {
    accountId,
    sourceId,
    createdAt: { $gte: since },
  });
  if (recent >= SEND_PER_MINUTE) {
    throw new AppError({
      code: 'too_many_requests',
      status: 429,
      messageKey: 'flows.send.errors.tooMany',
    });
  }
}

/**
 * The template, checked as the route can at once: one of hers, transactional, an email, and every
 * variable filled from the data, the person or her business, or a fallback. `{product}` is her
 * business's name, which the worker fills, so it never refuses here.
 */
async function checkedTemplate(ctx: Ctx, accountId: string, body: Body) {
  const template = await templateNamed(ctx, accountId, body.template);
  if (!template) throw refused('flows.send.errors.template');
  if (template.purpose !== 'transactional') throw refused('flows.send.errors.marketing');
  if (template.channel !== 'email') throw refused('flows.send.errors.notEmail');
  const version = await ctx.em.findOne(TemplateVersionEntity, {
    templateId: template.id,
    number: template.currentVersion,
  });
  if (!version) throw refused('flows.send.errors.template');
  const known = knownFrom({
    data: body.data,
    person: personFields({ name: body.to.name ?? null, email: body.to.email }),
    product: 'product',
  });
  const held = heldBy([version.subject, version.body], known, version.fallbacks);
  if (held) throw refused('flows.send.errors.empty', { name: held.name });
  return { template, version };
}

/**
 * One email her product asks for (C-137). The key, the template, a marketing template and a variable
 * with no value each answer 422 at once. The same `idempotencyKey` within 24 hours answers the first
 * answer and keeps nothing again. Otherwise the person is matched or added (`contacts`, no consent),
 * the request is kept as queued, and the worker's own job sends it as the product (`send-job.ts`): a
 * request can't act with the product's authority.
 */
export async function takeSend(ctx: Ctx, body: Body) {
  const sender = await senderOf(ctx, { key: body.key });
  if (!sender) throw refused('flows.send.errors.key');
  const { accountId, sourceId } = sender;
  const now = new Date();
  return ctx.em.transactional(async (em) => {
    const inner = { ...ctx, em };
    // Two retries at once wait for each other, so one key is one request.
    await em.execute('select pg_advisory_xact_lock(hashtext(?))', [
      `${accountId}:${body.idempotencyKey}`,
    ]);
    const same = await em.findOne(
      SendRequestEntity,
      {
        accountId,
        idempotencyKey: body.idempotencyKey,
        createdAt: { $gte: new Date(now.getTime() - SAME_FOR_MS) },
      },
      { orderBy: { createdAt: 'asc' } },
    );
    if (same) return { id: same.id, status: 'queued' as const };
    await perMinute(inner, accountId, sourceId, now);
    const { template, version } = await checkedTemplate(inner, accountId, body);
    const found = await senderOf(inner, { key: body.key, to: body.to });
    if (!found?.person) throw refused('flows.send.errors.key');
    const row = em.create(SendRequestEntity, {
      accountId,
      sourceId,
      keyBy: sender.createdBy,
      idempotencyKey: body.idempotencyKey,
      templateId: template.id,
      version: version.number,
      personId: found.person.id,
      data: body.data,
      status: 'queued',
      reason: null,
      detail: null,
      messageId: null,
      nextAt: now,
      createdAt: now,
      sentAt: null,
    });
    await em.flush();
    return { id: row.id, status: 'queued' as const };
  });
}

/** One request, by the key that asked and its ID; another workspace's, or a wrong key, is not there. */
export async function requestOf(ctx: Ctx, key: string, id: string): Promise<SendRequest> {
  const sender = await senderOf(ctx, { key });
  const row = sender
    ? await ctx.em.findOne(SendRequestEntity, { id, accountId: sender.accountId })
    : null;
  if (!row) throw notFound();
  return row;
}
