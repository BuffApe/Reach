// The emails that wait for a variable (C-135), from stored rows stood in: only a run held at a send for
// a variable, about a person, in a flow that is there; its template when the step names one.
import type { Ctx } from '@buffcore/server';
import { expect, it, vi } from 'vitest';
import { FlowEntity, RunEntity, RunStepEntity, StepEntity } from './flow-entity.ts';
import { TemplateEntity } from './template-entity.ts';
import { waitingRuns } from './waiting-routes.ts';

const at = new Date('2026-12-01T10:00:00Z');
const run = (id: string, over: object = {}) => ({
  id,
  flowId: 'flow',
  position: 0,
  subjectKind: 'contact',
  subjectId: `person-${id}`,
  data: { event: `event-${id}` },
  ...over,
});

function stored(rows: Map<unknown, unknown[]>) {
  const find = vi.fn(async (entity: unknown) => rows.get(entity) ?? []);
  return { em: { find } } as unknown as Ctx;
}

it('lists nothing when nothing is held', async () => {
  expect(await waitingRuns(stored(new Map()), 'team')).toEqual([]);
});

it('lists each run held for a variable, with its flow, event, person, template and name', async () => {
  const ctx = stored(
    new Map<unknown, unknown[]>([
      [
        RunEntity,
        [
          run('named'),
          run('plain', { position: 1, data: { event: 7 } }),
          run('gone', { flowId: 'deleted' }),
          run('nobody', { subjectKind: 'none' }),
          run('other'),
        ],
      ],
      [
        RunStepEntity,
        [
          { runId: 'named', position: 0, detail: { name: 'plan' }, at },
          { runId: 'plain', position: 1, detail: {}, at },
          { runId: 'gone', position: 0, detail: { name: 'plan' }, at },
          { runId: 'nobody', position: 0, detail: { name: 'plan' }, at },
        ],
      ],
      [FlowEntity, [{ id: 'flow', name: 'Receipt' }]],
      [
        StepEntity,
        [
          { flowId: 'flow', position: 0, settings: { template: 'tpl' } },
          { flowId: 'flow', position: 1, settings: { body: 'Hi' } },
        ],
      ],
      [TemplateEntity, [{ id: 'tpl', name: 'Receipt email' }]],
    ]),
  );
  expect(await waitingRuns(ctx, 'team')).toEqual([
    {
      run: 'named',
      flow: { id: 'flow', name: 'Receipt' },
      event: 'event-named',
      person: 'person-named',
      template: { id: 'tpl', name: 'Receipt email' },
      name: 'plan',
      at: at.toISOString(),
    },
    {
      run: 'plain',
      flow: { id: 'flow', name: 'Receipt' },
      event: null,
      person: 'person-plain',
      template: null,
      name: '',
      at: at.toISOString(),
    },
  ]);
});
