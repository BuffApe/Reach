import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { businessName } from './flow-business.ts';
import { type Flow, FlowEntity, RunEntity, RunStepEntity } from './flow-entity.ts';
import { frameFor } from './look-frame.ts';
import { firstNoteConnected } from './nudge-facts.ts';
import { nudgeSummary } from './nudge-progress.ts';
import { nudgeRead } from './nudge-read.ts';
import { isNudge, ONBOARDING_NUDGE } from './nudge-vocabulary.ts';
import { BETA_FEEDBACK } from './once-vocabulary.ts';
import type { getPlaybook, playbookRow, playbookStep } from './playbook-contract.ts';
import { type PlaybookTemplate, PlaybookTemplateEntity } from './playbook-entity.ts';
import {
  type KeptStep,
  type PlaybookState,
  type SpecStep,
  stepKey,
  textKey,
} from './playbook-vocabulary.ts';
import { oldWelcome, signUpsConnected, WELCOME } from './playbook-welcome.ts';
import { peekAudience } from './update-audience.ts';
import { WAITLIST, waitlistOf } from './waitlist-store.ts';
import { waitlistSummary } from './waitlist-workspace.ts';
import { weeklyLimitOf } from './weekly-limit.ts';
import { welcomeDraft } from './welcome-draft.ts';
import { welcomeLine, welcomeLook } from './welcome-look.ts';
import { welcomeProgress } from './welcome-progress.ts';

type Row = z.infer<typeof playbookRow>;
type Step = z.infer<typeof playbookStep>;
type Detail = Omit<z.infer<typeof getPlaybook.response>['playbook'], 'stops'>;

const IN_IT = ['running', 'waiting', 'held'] as const;

/** The workspace's playbooks: its flows that are copies of a template, by the template's key. */
export async function flowsByKey(ctx: Ctx, accountId: string): Promise<Map<string, Flow>> {
  const made = await ctx.em.find(FlowEntity, { accountId, playbook: { $ne: null } });
  // The query requires a playbook key.
  return new Map(made.map((one) => [one.playbook as string, one]));
}

export const templates = (ctx: Ctx) =>
  ctx.em.find(PlaybookTemplateEntity, {}, { orderBy: { position: 'asc' } });

/** What its flow did: who is in it, who finished, who is held, and what went out or was skipped by the gate. */
export async function countsOf(ctx: Ctx, accountId: string, flow: Flow | undefined) {
  const none = { inIt: 0, finished: 0, held: 0, sent: 0, skipped: 0 };
  if (!flow) return none;
  const runs = await ctx.em.find(RunEntity, { accountId, flowId: flow.id });
  const steps = runs.length
    ? await ctx.em.find(RunStepEntity, {
        accountId,
        runId: { $in: runs.map((run) => run.id) },
        kind: 'send',
      })
    : [];
  const count = (states: readonly string[]) =>
    runs.filter((run) => states.includes(run.state)).length;
  return {
    inIt: count(IN_IT),
    finished: count(['done']),
    held: count(['held']),
    sent: steps.filter((one) => one.reason === 'sent').length,
    skipped: steps.filter((one) => one.reason === 'gateSkipped').length,
  };
}

/** What a playbook needs before it can turn on: people who said yes to its topic. Null when it needs nothing. */
export async function needOf(ctx: Ctx, template: PlaybookTemplate) {
  const { needs, topic } = template.settings;
  if (needs !== 'consent' || !topic) return null;
  const agreed = (await peekAudience(ctx, {}, topic, 1)).agreed;
  if (agreed > 0) return null;
  // Those who agreed to email (a yes to email counts for the starter topic "updates") are who she could ask.
  return { topic, agreed, askable: (await peekAudience(ctx, {}, 'updates', 1)).agreed };
}

/** Starters are always on, the small-business ones come later, the rest are on, off, missing something or ready. */
export function stateOf(
  template: PlaybookTemplate,
  flow: Flow | undefined,
  missing: boolean,
): PlaybookState {
  if (template.starter) return 'starter';
  if (template.audience === 'small-business') return 'later';
  if (flow) return flow.state === 'on' ? 'on' : 'off';
  return missing ? 'cannot' : 'ready';
}

/** The business's name as Reach understood it, or the plain words for one it has not read yet. */
export async function businessOf(ctx: Ctx): Promise<string> {
  return (await businessName(ctx)) ?? ctx.t('flows.playbook.yourBusiness');
}

const rowOf = (ctx: Ctx, template: PlaybookTemplate, state: PlaybookState, sent: number): Row => ({
  key: template.key,
  name: ctx.t(textKey(template.key, 'name')),
  line: ctx.t(textKey(template.key, 'line')),
  icon: template.settings.icon,
  audience: template.audience,
  state,
  sent,
});

/** The list: each playbook with where it stands here, and how many are on. */
export async function listView(ctx: Ctx, accountId: string) {
  const flows = await flowsByKey(ctx, accountId);
  const items: Row[] = [];
  for (const template of await templates(ctx)) {
    const flow = flows.get(template.key);
    const welcome = template.key === WELCOME;
    const needsSignUps = welcome && !flow && !(await signUpsConnected(ctx));
    const needsFirstNote =
      template.key === ONBOARDING_NUDGE && !flow && !(await firstNoteConnected(ctx));
    const missing = flow
      ? false
      : needsSignUps || needsFirstNote || Boolean(await needOf(ctx, template));
    const counts = await countsOf(ctx, accountId, flow);
    const row = rowOf(ctx, template, stateOf(template, flow, missing), counts.sent);
    const nudge =
      isNudge(template.key) && flow?.state === 'on' && counts.sent > 0
        ? await nudgeSummary(ctx, flow)
        : null;
    items.push({
      ...row,
      ...(nudge ? { nudgeSummary: nudge } : {}),
      ...(needsSignUps ? { needsSignUps: true } : {}),
      ...(needsFirstNote ? { needsFirstNote: true } : {}),
      ...(welcome && flow?.state === 'on'
        ? { welcomeSummary: await summaryOf(ctx, flow, counts.skipped) }
        : {}),
    });
  }
  const waitlist = await waitlistOf(ctx, accountId);
  if (waitlist?.opened) {
    items.push({
      key: WAITLIST,
      name: ctx.t('flows.waitlist.name'),
      line: ctx.t('flows.waitlist.line'),
      icon: 'list-ordered',
      audience: 'founders',
      state: waitlist.open ? 'on' : 'off',
      sent: 0,
      waitlistSummary: await waitlistSummary(ctx, waitlist),
    });
  }
  return { items, on: items.filter((one) => one.state === 'on' || one.state === 'starter').length };
}

async function summaryOf(ctx: Ctx, flow: Flow, skipped: number) {
  const progress = await welcomeProgress(ctx, flow, false);
  return {
    replied: progress.replied,
    skipped,
    stopped: progress.stopped,
    latest: progress.latest,
  };
}

/** One step of the recipe in plain words: as she kept it, or as the template says it for her business. */
function stepView(
  ctx: Ctx,
  template: PlaybookTemplate,
  spec: SpecStep,
  business: string,
  kept?: KeptStep,
): Step {
  const { key } = template;
  const part = (suffix: string) => ctx.t(stepKey(key, spec.id, suffix), { business });
  return {
    id: spec.id,
    kind: spec.kind,
    title: kept?.title ?? ctx.t(stepKey(key, spec.id), { business }),
    ...(spec.detail ? { detail: part('detail') } : {}),
    ...(spec.body ? { body: kept?.body ?? part('body') } : {}),
    ...(spec.options
      ? {
          options: spec.options.map((one) => ({ id: one.id, label: part(`option.${one.id}`) })),
          chosen: kept?.chosen ?? spec.chosen,
        }
      : {}),
  };
}

/**
 * The recipe she sees: the steps the template has, with her words and her pick when she kept a recipe
 * (in her order, with any step she added), else in the template's order and words.
 */
export function stepsView(
  ctx: Ctx,
  template: PlaybookTemplate,
  business: string,
  flow?: Flow,
  drafted?: ReadonlyMap<string, KeptStep>,
): Step[] {
  // The original C-033 rows predate the approved filing step and dial notes.
  const steps: readonly SpecStep[] =
    template.starter && template.key === 'triage'
      ? [
          { id: 'when', kind: 'when', detail: true },
          { id: 'sort', kind: 'decide', detail: true },
          { id: 'file', kind: 'do' },
          { id: 'draft', kind: 'do' },
        ]
      : template.steps;
  const specs = new Map(steps.map((one) => [one.id, one]));
  const kept = flow?.playbookRecipe;
  if (!kept)
    return steps.map((one) => stepView(ctx, template, one, business, drafted?.get(one.id)));
  return kept.map((one) => {
    const spec = specs.get(one.id);
    return spec
      ? stepView(ctx, template, spec, business, one)
      : {
          id: one.id,
          kind: 'do' as const,
          title: one.title,
          detail: ctx.t('flows.playbook.added.detail'),
        };
  });
}

/** One playbook as the owner reads it: its recipe, who it reaches, its numbers and what is missing. */
export async function detailView(
  ctx: Ctx,
  accountId: string,
  template: PlaybookTemplate,
): Promise<Detail> {
  const flow = (await flowsByKey(ctx, accountId)).get(template.key);
  const need = flow ? null : await needOf(ctx, template);
  const business = await businessOf(ctx);
  const counts = await countsOf(ctx, accountId, flow);
  const isWelcome = template.key === WELCOME;
  const needsSignUps = isWelcome && !flow && !(await signUpsConnected(ctx));
  const welcome = isWelcome
    ? {
        product: business,
        takeover: !flow ? ((await oldWelcome(ctx, accountId))?.name ?? null) : null,
        takenOver:
          typeof flow?.triggerSettings.welcomeOldName === 'string'
            ? flow.triggerSettings.welcomeOldName
            : null,
        limit: await weeklyLimitOf(ctx, accountId),
        progress: flow ? await welcomeProgress(ctx, flow) : null,
      }
    : undefined;
  const sender =
    isWelcome && !needsSignUps && flow?.state !== 'on' ? await welcomeLine(ctx, accountId) : null;
  const lineId = sender && 'done' in sender ? sender.done : null;
  const look = lineId
    ? await welcomeLook(ctx, accountId, lineId, await frameFor(ctx, accountId, lineId))
    : null;
  const drafted =
    isWelcome && !flow && !needsSignUps ? await welcomeDraft(ctx, business) : undefined;
  const overlapLimit =
    template.key === BETA_FEEDBACK && !flow ? await weeklyLimitOf(ctx, accountId) : undefined;
  const nudge = isNudge(template.key)
    ? await nudgeRead(ctx, accountId, template.key, business, flow)
    : undefined;
  const reachOf = (suffix = '') => ({
    who: ctx.t(textKey(template.key, `reach.who${suffix}`)),
    short: ctx.t(textKey(template.key, `reach.short${suffix}`)),
  });
  // A choice that leaves people out (it has a rule) says who it reaches then: `reach.who.<choice>`.
  const reachBy = Object.fromEntries(
    template.steps
      .flatMap((one) => one.options ?? [])
      .filter((one) => one.rule || one.topic)
      .map((one) => [one.id, reachOf(`.${one.id}`)]),
  );
  return {
    ...rowOf(
      ctx,
      template,
      stateOf(template, flow, needsSignUps || Boolean(need) || Boolean(nudge?.needsFirstNote)),
      counts.sent,
    ),
    ...(nudge ? { nudge } : {}),
    ...(needsSignUps ? { needsSignUps: true } : {}),
    ...(overlapLimit !== undefined ? { overlapLimit } : {}),
    ...(welcome ? { welcome: { ...welcome, signature: look?.frame.signature } } : {}),
    steps: stepsView(ctx, template, business, flow, drafted).map((step) => {
      if (!look?.address || step.body === undefined) return step;
      const from = ctx.t('flows.playbook.welcome.from', { address: look.address });
      return {
        ...step,
        detail: step.id === 'mail-1' ? [step.detail, from].filter(Boolean).join(' · ') : from,
      };
    }),
    reach: reachOf(),
    reachBy,
    words: ctx.t(textKey(template.key, 'words'), { business }),
    channel: template.settings.channel,
    flow: flow?.id ?? null,
    counts,
    need,
  };
}
