import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { businessName } from './flow-business.ts';
import type { sendSettings } from './flow-contract.ts';
import type { Run } from './flow-entity.ts';
import type { Outcome } from './flow-step.ts';
import { dataFacts } from './run-data.ts';
import { TemplateEntity, TemplateVersionEntity } from './template-entity.ts';
import { fill, heldBy, keyOf, knownFrom, personFields, variablesIn } from './template-page.ts';
import type { Channel } from './vocabulary.ts';

type Settings = z.infer<typeof sendSettings>;

/** What a send step sends: the words, how it goes, and the template and version they came from, if any. */
export interface Content {
  channel: Channel;
  transactional: boolean;
  subject: string;
  body: string;
  /** The line the step's Sent from names (C-144), else its template's; the workspace's own line when none. */
  lineId: string | null;
  template?: { id: string; version: number };
}

/**
 * The words of a send step. A step with its own words (the recipe's fixed messages) sends those. A step
 * that names a template sends the version it names, or the one the owner has chosen, with each variable
 * filled (C-135) from the run's data (the event's properties), then the person, then the business. A
 * variable with no value holds the send and names it, instead of sending a gap, unless the owner gave
 * that variable a fallback. A template that is not there, or a version it does not have, skips the
 * step and says so.
 */
export async function contentFor(
  ctx: Ctx,
  accountId: string,
  run: Run,
  settings: Settings,
  person: { name: string | null; email?: string | null },
): Promise<Content | Outcome> {
  if (!settings.template) {
    return {
      channel: settings.channel,
      transactional: settings.transactional,
      subject: settings.subject,
      body: settings.body ?? '',
      lineId: settings.line ?? null,
    };
  }
  const template = await ctx.em.findOne(TemplateEntity, { id: settings.template, accountId });
  const number = settings.templateVersion ?? template?.currentVersion ?? 0;
  const version = template
    ? await ctx.em.findOne(TemplateVersionEntity, { templateId: template.id, number })
    : null;
  if (!template || !version) return { do: 'next', result: 'skipped', reason: 'noTemplate' };

  const words = [version.subject, version.body];
  const known = knownFrom({
    // What the event carries wins over the person's record and the profile; `event` is its ID, not a fact.
    data: dataFacts(run.data),
    person: personFields(person),
    product: variablesIn(...words).some((name) => keyOf(name) === 'product')
      ? await businessName(ctx)
      : null,
  });
  const held = heldBy(words, known, version.fallbacks);
  if (held) return { do: 'hold', reason: 'variableEmpty', detail: { name: held.name } };
  return {
    channel: template.channel,
    transactional: template.purpose === 'transactional' || settings.transactional,
    subject: fill(version.subject, known, version.fallbacks),
    body: fill(version.body, known, version.fallbacks),
    // Her Sent from on the step wins over the address the template names (C-144).
    lineId: settings.line ?? template.lineId ?? null,
    template: { id: template.id, version: version.number },
  };
}

/** Whether `contentFor` answered with what to send, and not with what the step does instead. */
export const isContent = (given: Content | Outcome): given is Content => 'subject' in given;
