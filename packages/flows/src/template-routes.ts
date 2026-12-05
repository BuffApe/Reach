import {
  type Ctx,
  callerAccountId,
  flushOrConflict,
  forbidden,
  handle,
  notFound,
} from '@buffcore/server';
import { refuseForeignLine } from './flow-line.ts';
import { may } from './rights.ts';
import {
  createTemplate,
  getTemplate,
  listTemplates,
  saveTemplateVersion,
  testSendTemplate,
  updateTemplate,
  useTemplateVersion,
} from './template-contract.ts';
import { TemplateEntity, TemplateVersionEntity } from './template-entity.ts';
import { type Fallbacks, keptFallbacks, variablesIn } from './template-page.ts';
import { testSend } from './template-test-send.ts';
import { findTemplate, refuseUnknown, templateRows, viewOf } from './template-views.ts';
import { MAX_TEMPLATES } from './template-vocabulary.ts';

const account = (ctx: Ctx) => {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  return accountId;
};

/**
 * Add a version of a template's words, refused if they name what can't be a variable. It keeps the
 * fallback of each variable its words use, and no other.
 */
function addVersion(
  ctx: Ctx,
  accountId: string,
  templateId: string,
  words: { subject: string; body: string; fallbacks: Fallbacks },
  number: number,
) {
  refuseUnknown(words.subject, words.body);
  const texts = [words.subject, words.body];
  ctx.em.create(TemplateVersionEntity, {
    accountId,
    templateId,
    number,
    subject: words.subject,
    body: words.body,
    variables: variablesIn(...texts),
    fallbacks: { ...keptFallbacks(texts, words.fallbacks) },
    at: new Date(),
  });
}

export const templateRoutes = [
  handle(listTemplates, async (_req, ctx) => {
    const accountId = account(ctx);
    const all = await ctx.em.find(
      TemplateEntity,
      { accountId },
      { orderBy: { createdAt: 'asc', id: 'asc' }, limit: MAX_TEMPLATES },
    );
    return { templates: await templateRows(ctx, accountId, all) };
  }),

  handle(getTemplate, async ({ params }, ctx) => {
    const accountId = account(ctx);
    return viewOf(ctx, accountId, await findTemplate(ctx, accountId, params.id));
  }),

  handle(createTemplate, async ({ body }, ctx) => {
    const accountId = await may(ctx, 'flows.create_template');
    const { subject, body: text, fallbacks, lineId, ...own } = body;
    // Before anything is made: a line that is not one of this workspace's stores nothing.
    if (lineId) await refuseForeignLine(ctx, lineId);
    const made = ctx.em.create(TemplateEntity, {
      accountId,
      ...own,
      lineId: lineId ?? null,
      currentVersion: 1,
      createdAt: new Date(),
    });
    addVersion(ctx, accountId, made.id, { subject, body: text, fallbacks }, 1);
    await flushOrConflict(ctx.em);
    return viewOf(ctx, accountId, made);
  }),

  handle(updateTemplate, async ({ params, body }, ctx) => {
    const accountId = await may(ctx, 'flows.update_template');
    const found = await findTemplate(ctx, accountId, params.id);
    if (body.lineId) await refuseForeignLine(ctx, body.lineId);
    if (body.name !== undefined) found.name = body.name;
    if (body.purpose !== undefined) found.purpose = body.purpose;
    if (body.lineId !== undefined) found.lineId = body.lineId;
    await ctx.em.flush();
    return viewOf(ctx, accountId, found);
  }),

  handle(saveTemplateVersion, async ({ params, body }, ctx) => {
    const accountId = await may(ctx, 'flows.save_template_version');
    const found = await findTemplate(ctx, accountId, params.id);
    // Versions are numbered from 1 with no gaps, so the next is one more than how many there are.
    const number = (await ctx.em.count(TemplateVersionEntity, { templateId: found.id })) + 1;
    addVersion(ctx, accountId, found.id, body, number);
    found.currentVersion = number;
    await flushOrConflict(ctx.em);
    return viewOf(ctx, accountId, found);
  }),

  handle(useTemplateVersion, async ({ params, body }, ctx) => {
    const accountId = await may(ctx, 'flows.use_template_version');
    const found = await findTemplate(ctx, accountId, params.id);
    const has = await ctx.em.count(TemplateVersionEntity, {
      templateId: found.id,
      number: body.version,
    });
    if (has === 0) throw notFound();
    found.currentVersion = body.version;
    await ctx.em.flush();
    return viewOf(ctx, accountId, found);
  }),

  handle(testSendTemplate, async ({ params, body }, ctx) => {
    const accountId = await may(ctx, 'flows.test_send_template');
    const found = await findTemplate(ctx, accountId, params.id);
    const current = await ctx.em.findOneOrFail(TemplateVersionEntity, {
      templateId: found.id,
      number: found.currentVersion,
    });
    return testSend(ctx, accountId, found, current, body);
  }),
];
