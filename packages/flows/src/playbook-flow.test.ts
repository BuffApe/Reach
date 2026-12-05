import type { Ctx } from '@buffcore/server';
import { expect, it, vi } from 'vitest';
import { type Flow, StepEntity } from './flow-entity.ts';
import type { PlaybookTemplate } from './playbook-entity.ts';
import { turnOn } from './playbook-flow.ts';
import { TemplateEntity, TemplateVersionEntity } from './template-entity.ts';
import { NOT_ACTIVATED } from './test/product-flows.ts';

const when = { id: 'when', title: 'Signs up' };
const wait = { id: 'wait-1', title: 'Wait two days' };
const recipe = {
  key: 'welcome',
  audience: 'founders',
  starter: false,
  settings: {
    icon: 'mail',
    channel: 'email',
    topic: 'updates',
    trigger: { kind: 'event', event: 'signed_up' },
  },
  steps: [
    { id: when.id, kind: 'when' },
    { id: wait.id, kind: 'do', act: 'wait', minutes: 2880 },
    { id: 'mail-1', kind: 'do', act: 'send', body: true },
    { id: 'mail-2', kind: 'do', act: 'send', body: true },
  ],
} as PlaybookTemplate;

function storedRecipe() {
  const flow: Flow = {
    id: 'flow',
    accountId: 'team',
    name: 'Series',
    source: 'playbook',
    trigger: 'event',
    triggerSettings: { event: 'signed_up', welcomeOldName: 'Welcome new people' },
    state: 'paused',
    playbook: 'welcome',
    playbookRecipe: [],
    createdAt: new Date('2026-11-28T14:00Z'),
    stops: null,
    ...NOT_ACTIVATED,
  };
  const first = { id: 'first', currentVersion: 1 };
  const second = { id: 'second', currentVersion: 2 };
  const em = {
    findOne: vi.fn(async (entity, where) =>
      entity === TemplateEntity ? (where.id === first.id ? first : second) : flow,
    ),
    findOneOrFail: vi.fn(async (_entity, where) =>
      where.templateId === first.id
        ? { subject: 'Welcome', body: 'Earlier words.' }
        : { subject: 'Try this', body: 'Second email.' },
    ),
    find: vi
      .fn()
      .mockResolvedValue([
        { settings: { playbookStep: 'mail-1', template: first.id } },
        { settings: { playbookStep: 'mail-2', template: second.id } },
      ]),
    count: vi.fn().mockResolvedValue(1),
    create: vi.fn(),
    nativeDelete: vi.fn(),
    flush: vi.fn(),
  };
  const ctx = { em, t: () => 'there' } as unknown as Ctx;
  return { ctx, em, flow, first, second };
}

it('rejects a welcome recipe made entirely of waits before changing its stored steps', async () => {
  const { ctx, em, flow } = storedRecipe();
  await expect(turnOn(ctx, 'team', recipe, 'Series', [when, wait])).rejects.toMatchObject({
    messageKey: 'flows.errors.playbookEmpty',
  });
  expect(flow.state).toBe('paused');
  expect(em.nativeDelete).not.toHaveBeenCalled();
});

it('versions only the changed welcome email and preserves the order and IDs of the saved steps', async () => {
  const { ctx, em, flow, first, second } = storedRecipe();
  const kept = [
    when,
    { id: 'mail-2', title: 'Send “Try this”', body: 'Second email.' },
    wait,
    { id: 'mail-1', title: 'Send “Welcome”', body: 'Changed words.' },
  ];
  await expect(turnOn(ctx, 'team', recipe, 'Series', kept)).resolves.toMatchObject({
    state: 'on',
    triggerSettings: { welcomeOldName: 'Welcome new people' },
    playbookRecipe: kept,
  });
  expect(first.currentVersion).toBe(2);
  expect(second.currentVersion).toBe(2);
  expect(em.findOneOrFail).toHaveBeenCalledWith(TemplateVersionEntity, {
    templateId: second.id,
    number: 2,
  });
  expect(em.create.mock.calls.filter(([entity]) => entity === TemplateVersionEntity)).toEqual([
    [
      TemplateVersionEntity,
      expect.objectContaining({
        templateId: first.id,
        number: 2,
        subject: 'Welcome',
        body: 'Changed words.',
      }),
    ],
  ]);
  expect(em.create.mock.calls.filter(([entity]) => entity === StepEntity)).toMatchObject([
    [
      StepEntity,
      { flowId: flow.id, position: 0, settings: { template: second.id, playbookStep: 'mail-2' } },
    ],
    [
      StepEntity,
      { flowId: flow.id, position: 1, settings: { minutes: 2880, playbookStep: 'wait-1' } },
    ],
    [
      StepEntity,
      { flowId: flow.id, position: 2, settings: { template: first.id, playbookStep: 'mail-1' } },
    ],
  ]);
});
