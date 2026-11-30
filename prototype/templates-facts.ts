/**
 * What a template says about itself (C-069): which flows use it, who is waiting on it, who gets a
 * receipt and when, whether her product is connected, what it costs, and what saving changes. Read
 * from the flows she has, so the flow screen and these say the same.
 */

import { formatDate } from '@buffcore/i18n';
import type { TemplateFacts, TemplateVariable } from '../apps/app/src/screens/TemplateView.tsx';
import { spentText } from './cost-words.ts';
import { perEmail, SEND_CENTS, UPDATE, WORKSPACE_START } from './data/facts.ts';
import type { FlowRec } from './data/flows.ts';
import { sourceOf, type TemplateRec, variablesOf } from './data/templates.ts';
import { flowsNow, inItNow } from './flow-now.ts';
import { ago } from './flows-screens.tsx';
import type { Common } from './screen-common.ts';
import type { Page } from './store.ts';
import type { Tpl } from './templates-store.ts';

const names = (c: Common, list: readonly string[]) =>
  new Intl.ListFormat(c.locale, { style: 'long', type: 'conjunction' }).format(list);

/** The flows whose send step uses the template, as they stand: each "stops for" rule applied. */
export const flowsUsing = (page: Page, id: string): FlowRec[] =>
  flowsNow(page).filter((f) => f.template === id || f.steps.some((s) => s.template === id));

/** The line it goes from: the one its flow's send step says, so the flow and the template agree. */
export const lineFor = (page: Page, x: TemplateRec): string =>
  flowsUsing(page, x.id)
    .flatMap((f) => f.steps)
    .find((s) => s.template === x.id && s.line)?.line ??
  page.reaches.tpl.lines[x.id] ??
  x.line;

/** The names of the flows that use it, or that none does. */
export function usedNames(page: Page, c: Common, id: string): string {
  const flows = flowsUsing(page, id);
  return flows.length > 0
    ? names(
        c,
        flows.map((f) => f.name),
      )
    : c.t('app.tpl.usedBy.none');
}

/** What saving changes, before she saves: the flows that use it and who is already waiting in them. */
export function saveNote(page: Page, c: Common, x: TemplateRec): string {
  const flows = flowsUsing(page, x.id);
  if (flows.length === 0) return c.t('app.tpl.saveNote.none');
  const list = names(
    c,
    flows.map((f) => f.name),
  );
  if (x.trigger) return c.t('app.tpl.saveNote.product', { flows: list });
  // Only who is in it now: not those who replied, or who left by its rule.
  const waiting = flows.reduce((n, f) => n + inItNow(f), 0);
  return waiting > 0
    ? c.t('app.tpl.saveNote.waiting', { flows: list, waiting })
    : c.t('app.tpl.saveNote.flows', { flows: list });
}

/** Who is held by an empty variable: the real people in the flow that uses it, or the sample person only. */
export function heldText(page: Page, c: Common, id: string, name: string | undefined): string {
  if (!name) return '';
  const flow = flowsUsing(page, id).find((f) => f.holds > 0 && f.holdVar === name);
  if (!flow) return c.t('app.tpl.held.sample', { name });
  const held = flow.people.filter((p) => p.state === 'held').map((p) => p.name);
  return c.t('app.tpl.held.people', {
    name,
    count: held.length,
    flow: flow.name,
    names: names(c, held),
  });
}

/** Who gets it and when, whether her product is connected and when it last told us, and the cost. */
export function factsOf(page: Page, c: Common, x: TemplateRec): TemplateFacts | undefined {
  if (!x.trigger) return undefined;
  const src = flowsUsing(page, x.id).find((f) => f.transactional)?.source ?? x.link;
  const connected = src?.connected ?? false;
  const minutes = src?.agoMinutes;
  const link = !connected
    ? c.t('app.tpl.link.off')
    : minutes === undefined
      ? c.t('app.tpl.link.noneYet')
      : c.t('app.tpl.link.on', { when: ago(minutes, c) });
  return {
    who: c.t(`app.tpl.who.${x.id}`),
    link,
    connected,
    // This template's own sends since the workspace began: a reset talks about resets.
    cost: c.t('app.tpl.cost', {
      rate: perEmail(c.locale),
      sendCost: c.money(SEND_CENTS),
      // Her update, to the beta users who agreed: the same count the card says.
      people: c.fmt(UPDATE.agreed),
      count: x.last?.count ?? 0,
      spent: spentText(x.last?.count ?? 0, c),
      start: formatDate(c.locale, WORKSPACE_START, { dateStyle: 'medium' }),
      balance: c.money(page.balance),
      zero: c.money(0),
    }),
  };
}

/** The variables in her words, each with where its value comes from; an empty one with a word to use counts as filled. */
export function variablesNow(s: Tpl, c: Common): TemplateVariable[] {
  const word = s.fallback.trim();
  return variablesOf(`${s.subject} ${s.body}`).map((v) => {
    const source = sourceOf(v.name);
    const used = v.state === 'empty' && word !== '';
    return {
      name: v.name,
      state: used ? 'filled' : v.state,
      value: used ? word : v.value,
      source: source ? c.t(`app.tpl.source.${source}`) : undefined,
    };
  });
}
