import { AppError, handle, notFound } from '@buffcore/server';
import { FlowEntity } from './flow-entity.ts';
import { timeRef } from './flow-scheduled.ts';
import { startRun } from './flow-start.ts';
import { want } from './flow-step.ts';
import { flowView, notOn, runView } from './flow-views.ts';
import { isNudge, retiredTrial } from './nudge-vocabulary.ts';
import { notTurnable } from './playbook-flow.ts';
import { WELCOME } from './playbook-welcome.ts';
import { may } from './rights.ts';
import { schedule, setFlowTrigger } from './trigger-contract.ts';
import { partsOf, type TimeSettings } from './trigger-settings.ts';
import { nextTime } from './trigger-time.ts';

const refuse = (status: 400 | 409, messageKey: string) =>
  new AppError({
    code: status === 400 ? 'bad_request' : 'conflict',
    status,
    messageKey,
  });

/** What `contacts.find` says of a person, as far as a time needs: who they are and where. */
interface Found {
  id: string | null;
  zone: { name: string } | null;
}

export const triggerRoutes = [
  handle(setFlowTrigger, async ({ params, body }, ctx) => {
    const accountId = await may(ctx, 'flows.set_flow_trigger');
    const flow = await ctx.em.findOne(FlowEntity, { id: params.id, accountId });
    if (!flow) throw notFound();
    if (flow.playbook === WELCOME || isNudge(flow.playbook) || retiredTrial(flow.playbook))
      throw notTurnable();
    Object.assign(flow, partsOf(body));
    await ctx.em.flush();
    return { flow: await flowView(ctx, flow) };
  }),

  handle(schedule, async ({ body }, ctx) => {
    const accountId = await may(ctx, 'flows.schedule');
    const flow = await ctx.em.findOne(FlowEntity, { id: body.flow, accountId });
    if (!flow) throw notFound();
    if (flow.state !== 'on') throw notOn();
    if (flow.trigger !== 'time') throw refuse(409, 'flows.errors.notTimed');
    // Their own zone, asked of `contacts` by key (it always says one for a person it knows: their file's,
    // their phone's or the business's own); UTC where `contacts` is not there.
    const found = await want<Found>(ctx, 'contacts.find', { query: { id: body.person } });
    if ('done' in found && !found.done.id) throw notFound();
    const zone = 'done' in found ? (found.done.zone as { name: string }).name : 'UTC';
    const next = nextTime(flow.triggerSettings as TimeSettings, zone, new Date(), body.data);
    if ('none' in next) {
      throw next.none === 'noDate'
        ? refuse(400, 'flows.errors.noDate')
        : refuse(409, 'flows.errors.noTimeLeft');
    }
    // The person and the day are the run's ref: the same person on the same day is one run, however often they are put on.
    const { run, created } = await startRun(ctx, flow, {
      subject: { kind: 'contact', id: body.person },
      ref: timeRef(body.person, next.day),
      data: { ...body.data, zone },
      at: next.at,
    });
    await ctx.em.flush();
    return { run: await runView(ctx, run.id, accountId), created };
  }),
];
