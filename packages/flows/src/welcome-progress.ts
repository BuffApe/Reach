import type { Ctx } from '@buffcore/server';
import { type Flow, type Run, RunEntity, RunStepEntity } from './flow-entity.ts';
import { want } from './flow-step.ts';
import { openedMessages, repliesToMessages } from './welcome-message-facts.ts';
import { archivedSteps, stepsFor } from './welcome-recipe.ts';

const MINUTE = 60_000;
const ACTIVE = ['running', 'waiting', 'held'] as const;

interface Person {
  name: string | null;
  zone: { name: string } | null;
}

async function personOf(ctx: Ctx, id: string) {
  const found = await want<Person>(ctx, 'contacts.find', { query: { id } });
  return 'done' in found ? found.done : null;
}

const nameOf = (ctx: Ctx, person: Person | null) =>
  person?.name || ctx.t('flows.playbook.welcome.unnamed');

export async function welcomeProgress(ctx: Ctx, flow: Flow, detail = true) {
  const { accountId } = flow;
  const runs = await ctx.em.find(RunEntity, { accountId, flowId: flow.id });
  const engine = detail ? await stepsFor(ctx, flow.id) : [];
  const logs = runs.length
    ? await ctx.em.find(RunStepEntity, { accountId, runId: { $in: runs.map((run) => run.id) } })
    : [];
  const sends = logs.filter((log) => log.reason === 'sent');
  const messages = new Map(
    sends.flatMap((log) => (log.detail.message ? [[log.detail.message, log] as const] : [])),
  );
  const ids = [...messages.keys()];
  const opened = detail ? await openedMessages(ctx, ids) : new Set<string>();
  const replies = await repliesToMessages(ctx, ids);
  const runById = new Map(runs.map((run) => [run.id, run]));
  const personFor = (run: Run | undefined) =>
    run ? personOf(ctx, run.subjectId) : Promise.resolve(null);
  const stopped = logs.filter((log) => log.detail.unopened === 'yes');
  const sentTo = new Set(sends.map((one) => one.runId));
  const notAgreed = new Set(
    logs
      .filter(
        (log) =>
          !sentTo.has(log.runId) &&
          log.reason === 'gateSkipped' &&
          log.detail.why?.startsWith('consent'),
      )
      .map((log) => log.runId),
  );
  const latest = flow.playbookRecipe?.some((step) => step.id === 'tell') ? replies[0] : undefined;
  const replier = latest ? runById.get(messages.get(latest.answeredId)?.runId ?? '') : undefined;
  let number = 0;
  const emails = engine.flatMap((step) => {
    if (step.kind !== 'send') return [];
    const counts = sends.filter((log) => log.detail.playbookStep === step.settings.playbookStep);
    return [
      {
        id: String(step.settings.playbookStep),
        position: step.position,
        number: ++number,
        sent: counts.length,
        opened: counts.filter((log) => opened.has(log.detail.message ?? '')).length,
      },
    ];
  });
  const next = await Promise.all(
    (detail ? runs : [])
      .filter((run) => ACTIVE.some((state) => run.state === state))
      .map(async (run) => {
        const plan = archivedSteps(run.data.welcomePlan, engine);
        const email = plan.find((one) => one.kind === 'send' && one.position >= run.position);
        if (!email) return null;
        const number =
          plan.slice(0, email.position).filter((one) => one.kind === 'send').length + 1;
        const waiting = plan.slice(run.position, email.position);
        const minutes = plan
          .slice(0, email.position)
          .reduce(
            (sum, step) => sum + (step.kind === 'wait' ? Number(step.settings.minutes ?? 0) : 0),
            0,
          );
        const at =
          run.nextAt ?? new Date(Math.max(Date.now(), run.startedAt.getTime() + minutes * MINUTE));
        const person = await personFor(run);
        return {
          id: run.id,
          name: nameOf(ctx, person),
          at: at.toISOString(),
          zone: person?.zone?.name ?? 'UTC',
          number,
          quiet: run.data.waitWhy === 'quietOver',
          ifOpened: waiting.some((step) => step.kind === 'decide'),
        };
      }),
  );
  const pending = next
    .flatMap((row) => (row ? [row] : []))
    .sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
  return {
    emails,
    next: pending,
    neverOpened: await Promise.all(
      (detail ? stopped : []).map(async (log) =>
        nameOf(ctx, await personFor(runById.get(log.runId))),
      ),
    ),
    stopped: stopped.length,
    notAgreed: notAgreed.size,
    replied: new Set(replies.map((reply) => messages.get(reply.answeredId)?.runId)).size,
    latest:
      latest && replier
        ? {
            name: nameOf(ctx, await personFor(replier)),
            thread: latest.threadId,
          }
        : null,
  };
}
