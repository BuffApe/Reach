import { AppError, type Ctx, notFound } from '@buffcore/server';
import type { z } from 'zod';
import { FlowEntity, RunStepEntity, StepEntity } from './flow-entity.ts';
import type { templateRow, templateView, versionRow } from './template-contract.ts';
import {
  type Template,
  TemplateEntity,
  type TemplateVersion,
  TemplateVersionEntity,
} from './template-entity.ts';
import { isVariableName, variablesIn } from './template-page.ts';
import { productLast, sentFromTemplate } from './template-sent.ts';

type Row = z.infer<typeof templateRow>;
type Version = z.infer<typeof versionRow>;
type View = z.infer<typeof templateView>;

/** A template that is not this workspace's, or is not there. */
export async function findTemplate(ctx: Ctx, accountId: string, id: string): Promise<Template> {
  const found = await ctx.em.findOne(TemplateEntity, { id, accountId });
  if (!found) throw notFound();
  return found;
}

/**
 * Words in braces that can't be a variable (C-135: any name of letters, digits and spaces, up to 40,
 * can): refused when it is saved, so a send never has one.
 */
export function refuseUnknown(...texts: string[]): void {
  const unknown = variablesIn(...texts).find((name) => !isVariableName(name));
  if (unknown !== undefined) {
    throw new AppError(
      { code: 'bad_request', status: 400, messageKey: 'flows.errors.unknownVariable' },
      { name: unknown },
    );
  }
}

/** The versions of one template, oldest first. */
export const versionsOf = (ctx: Ctx, templateId: string) =>
  ctx.em.find(TemplateVersionEntity, { templateId }, { orderBy: { number: 'asc' } });

/** One version as the contract says it. */
export const versionOut = (one: TemplateVersion): Version => ({
  n: one.number,
  at: one.at.toISOString(),
  subject: one.subject,
  body: one.body,
  fallbacks: one.fallbacks,
  variables: one.variables,
});

/** The flows whose send step names each template, by template ID. */
async function usedBy(ctx: Ctx, accountId: string): Promise<Map<string, Row['usedBy']>> {
  const steps = await ctx.em.find(StepEntity, { accountId, kind: 'send' });
  const named = steps.filter((one) => typeof one.settings.template === 'string');
  const flows = named.length
    ? await ctx.em.find(FlowEntity, { id: { $in: [...new Set(named.map((one) => one.flowId))] } })
    : [];
  const by = new Map<string, Row['usedBy']>();
  for (const one of named) {
    const flow = flows.find((candidate) => candidate.id === one.flowId);
    const list = by.get(one.settings.template as string) ?? [];
    if (flow && !list.some((used) => used.id === flow.id))
      list.push({ id: flow.id, name: flow.name });
    by.set(one.settings.template as string, list);
  }
  return by;
}

/**
 * The last message sent from the template and how many it has sent so far: a flow's, and her
 * product's one call (C-137), counted together.
 */
async function lastSent(ctx: Ctx, accountId: string, id: string): Promise<Row['last']> {
  const where = { accountId, templateId: id, reason: 'sent' as const };
  const latest = await ctx.em.findOne(RunStepEntity, where, { orderBy: { at: 'desc' } });
  const product = await productLast(ctx, accountId, id);
  if (!latest && !product) return null;
  const flows = latest ? await ctx.em.count(RunStepEntity, where) : 0;
  const newest = Math.max(latest?.at.getTime() ?? 0, product?.at.getTime() ?? 0);
  return { at: new Date(newest).toISOString(), count: flows + (product?.count ?? 0) };
}

/** How much of a version's words a Send step shows: its first line, cut at a word. */
const OPENING = 160;

/** The start of some words: the first line, up to a length, cut at a word with an ellipsis. */
export function openingOf(body: string): string {
  const first = body.trim().split('\n')[0] ?? '';
  if (first.length <= OPENING) return first;
  const cut = first.slice(0, OPENING);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1))}…`;
}

/** The version in use's opening, by template ID. */
async function openings(ctx: Ctx, list: Template[]) {
  const rows = list.length
    ? await ctx.em.find(TemplateVersionEntity, {
        $or: list.map((one) => ({ templateId: one.id, number: one.currentVersion })),
      })
    : [];
  return new Map(rows.map((row) => [row.templateId, openingOf(row.body)]));
}

/** Templates as the contract says them, oldest first, with what each last sent and which flows use it. */
export async function templateRows(ctx: Ctx, accountId: string, list: Template[]): Promise<Row[]> {
  const used = await usedBy(ctx, accountId);
  const opening = await openings(ctx, list);
  return Promise.all(
    list.map(async (one) => ({
      opening: opening.get(one.id) ?? '',
      id: one.id,
      purpose: one.purpose,
      channel: one.channel,
      name: one.name,
      lineId: one.lineId ?? null,
      current: one.currentVersion,
      last: await lastSent(ctx, accountId, one.id),
      usedBy: used.get(one.id) ?? [],
    })),
  );
}

/** One template with every version it has. */
export async function viewOf(ctx: Ctx, accountId: string, one: Template): Promise<View> {
  const [row] = await templateRows(ctx, accountId, [one]);
  return {
    template: row as Row,
    versions: (await versionsOf(ctx, one.id)).map(versionOut),
    sent: await sentFromTemplate(ctx, accountId, one.id),
  };
}
