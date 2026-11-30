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
import { sourceOf, variablesIn } from './template-page.ts';

type Row = z.infer<typeof templateRow>;
type Version = z.infer<typeof versionRow>;
type View = z.infer<typeof templateView>;

/** A template that is not this workspace's, or is not there. */
export async function findTemplate(ctx: Ctx, accountId: string, id: string): Promise<Template> {
  const found = await ctx.em.findOne(TemplateEntity, { id, accountId });
  if (!found) throw notFound();
  return found;
}

/** A word in a template that is no variable: refused when it is saved, so a send never has one. */
export function refuseUnknown(...texts: string[]): void {
  const unknown = variablesIn(...texts).find((name) => sourceOf(name) === undefined);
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
  fallback: one.fallback,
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

/** The last message a flow sent from the template, and how many it has sent so far. */
async function lastSent(ctx: Ctx, accountId: string, id: string): Promise<Row['last']> {
  const where = { accountId, templateId: id, reason: 'sent' as const };
  const latest = await ctx.em.findOne(RunStepEntity, where, { orderBy: { at: 'desc' } });
  if (!latest) return null;
  return { at: latest.at.toISOString(), count: await ctx.em.count(RunStepEntity, where) };
}

/** Templates as the contract says them, oldest first, with what each last sent and which flows use it. */
export async function templateRows(ctx: Ctx, accountId: string, list: Template[]): Promise<Row[]> {
  const used = await usedBy(ctx, accountId);
  return Promise.all(
    list.map(async (one) => ({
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
  };
}
