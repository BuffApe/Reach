import type { Ctx } from '@buffcore/server';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Flow } from './flow-entity.ts';
import { flowRoutes } from './flow-routes.ts';
import type { PlaybookTemplate } from './playbook-entity.ts';
import { refuseOtherSteps, turnOn } from './playbook-flow.ts';
import { businessOf, flowsByKey, stepsView } from './playbook-read.ts';
import { oldWelcome, signUpsConnected } from './playbook-welcome.ts';
import { may } from './rights.ts';
import { NOT_ACTIVATED } from './test/product-flows.ts';
import { welcomeDraft } from './welcome-draft.ts';
import { keepPendingRecipe } from './welcome-recipe.ts';
import { resumeWelcome } from './welcome-run.ts';
import { changeWelcome } from './welcome-state.ts';

vi.mock('./playbook-flow.ts', async (original) => ({
  ...(await original<typeof import('./playbook-flow.ts')>()),
  refuseOtherSteps: vi.fn(),
  turnOn: vi.fn(),
}));
vi.mock('./playbook-read.ts', () => ({
  businessOf: vi.fn(),
  flowsByKey: vi.fn(),
  stepsView: vi.fn(),
}));
vi.mock('./playbook-welcome.ts', async (original) => ({
  ...(await original<typeof import('./playbook-welcome.ts')>()),
  oldWelcome: vi.fn(),
  signUpsConnected: vi.fn(),
}));
vi.mock('./welcome-draft.ts', () => ({ welcomeDraft: vi.fn() }));
vi.mock('./welcome-recipe.ts', () => ({ keepPendingRecipe: vi.fn() }));
vi.mock('./welcome-run.ts', () => ({ resumeWelcome: vi.fn() }));
vi.mock('./rights.ts', () => ({ may: vi.fn().mockResolvedValue('team') }));

const template = { key: 'welcome' } as PlaybookTemplate;
const steps = [{ id: 'mail-1', title: 'Send “Hello”', body: 'Hello again.' }];
const installed = (state: Flow['state']) =>
  ({
    id: 'flow',
    name: 'Welcome series',
    accountId: 'team',
    playbook: 'welcome',
    source: 'playbook',
    trigger: 'event',
    state,
    triggerSettings: { event: 'signed_up' },
    playbookRecipe: steps,
    createdAt: new Date('2026-11-28T14:00Z'),
    stops: null,
    ...NOT_ACTIVATED,
  }) as Flow;

function context() {
  const em = { execute: vi.fn() };
  const ctx = {
    t: () => 'Welcome series',
    em: { transactional: async <T>(apply: (tx: typeof em) => Promise<T>) => apply(em) },
  } as unknown as Ctx;
  return { ctx, em };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(may).mockResolvedValue('team');
  vi.mocked(flowsByKey).mockResolvedValue(new Map());
  vi.mocked(signUpsConnected).mockResolvedValue(true);
});

it('pauses only an active series and refuses edits while it is on', async () => {
  const { ctx } = context();
  await changeWelcome(ctx, 'team', template, { state: 'off' });
  const flow = installed('on');
  vi.mocked(flowsByKey).mockResolvedValue(new Map([['welcome', flow]]));
  await changeWelcome(ctx, 'team', template, { state: 'on' });
  await expect(changeWelcome(ctx, 'team', template, { state: 'on', steps })).rejects.toMatchObject({
    messageKey: 'flows.errors.playbookIsOn',
  });
  await changeWelcome(ctx, 'team', template, { state: 'off' });
  expect(flow.state).toBe('paused');
  await changeWelcome(ctx, 'team', template, { state: 'off' });
  expect(turnOn).not.toHaveBeenCalled();
});

it('documents the existing recipe before resuming with changed steps, but reuses identical steps', async () => {
  const { ctx, em } = context();
  const flow = installed('paused');
  vi.mocked(flowsByKey).mockResolvedValue(new Map([['welcome', flow]]));
  await changeWelcome(ctx, 'team', template, { state: 'on', steps });
  expect(keepPendingRecipe).not.toHaveBeenCalled();
  expect(flow.state).toBe('on');
  flow.state = 'paused';
  const edited = [{ id: 'mail-1', title: 'Send “A new welcome”' }];
  await changeWelcome(ctx, 'team', template, { state: 'on', steps: edited });
  const inner = expect.objectContaining({ em });
  expect(refuseOtherSteps).toHaveBeenCalledWith(template, edited);
  expect(keepPendingRecipe).toHaveBeenCalledWith(inner, 'team', flow.id);
  expect(turnOn).toHaveBeenCalledWith(inner, 'team', template, flow.name, edited);
  expect(vi.mocked(keepPendingRecipe).mock.invocationCallOrder[0]).toBeLessThan(
    vi.mocked(turnOn).mock.invocationCallOrder[0] ?? 0,
  );
  expect(resumeWelcome).toHaveBeenLastCalledWith(inner, 'team', flow.id);
});

it('requires sign-ups on first activation and keeps the supplied steps without drafting again', async () => {
  const { ctx, em } = context();
  const flow = installed('on');
  vi.mocked(turnOn).mockResolvedValue(flow);
  vi.mocked(signUpsConnected).mockResolvedValueOnce(false);
  await expect(changeWelcome(ctx, 'team', template, { state: 'on', steps })).rejects.toMatchObject({
    messageKey: 'flows.errors.welcomeNeedsEvents',
  });
  expect(turnOn).not.toHaveBeenCalled();
  await changeWelcome(ctx, 'team', template, { state: 'on', steps });
  expect(turnOn).toHaveBeenCalledWith(
    expect.objectContaining({ em }),
    'team',
    template,
    'Welcome series',
    steps,
  );
  expect(welcomeDraft).not.toHaveBeenCalled();
  expect(flow.triggerSettings).toMatchObject({ welcomeStartsAt: expect.any(String) });
});

it('uses the draft on first activation and disables the earlier single welcome in the same transaction', async () => {
  const { ctx, em } = context();
  const flow = installed('on');
  const old = { ...installed('on'), id: 'old', name: 'Welcome new people' };
  const drafted = new Map(steps.map((one) => [one.id, one]));
  vi.mocked(businessOf).mockResolvedValue('Lumen');
  vi.mocked(welcomeDraft).mockResolvedValue(drafted);
  vi.mocked(stepsView).mockReturnValue(steps.map((one) => ({ ...one, kind: 'do' })));
  vi.mocked(turnOn).mockResolvedValue(flow);
  vi.mocked(oldWelcome).mockResolvedValue(old);
  await changeWelcome(ctx, 'team', template, { state: 'on' });
  expect(stepsView).toHaveBeenCalledWith(
    expect.objectContaining({ em }),
    template,
    'Lumen',
    undefined,
    drafted,
  );
  expect(old).toMatchObject({ state: 'paused', triggerSettings: { welcomeTakenOver: true } });
  expect(flow.triggerSettings).toMatchObject({ welcomeOldName: old.name });
});

it('uses the playbook lifecycle from the flow switch and refuses a manual start', async () => {
  const { ctx } = context();
  const flow = installed('on');
  const refresh = vi.fn();
  Object.assign(ctx.em, {
    findOne: vi.fn().mockResolvedValue(flow),
    findOneOrFail: vi.fn().mockResolvedValue(template),
    refresh,
    find: vi.fn().mockResolvedValue([]),
  });
  vi.mocked(flowsByKey).mockResolvedValue(new Map([['welcome', flow]]));
  const state = flowRoutes.find((route) => route.route.name === 'set_flow_state');
  const start = flowRoutes.find((route) => route.route.name === 'start');
  expect(state).toBeDefined();
  expect(start).toBeDefined();
  const change = (next: Flow['state']) =>
    state?.handler({ params: { id: flow.id }, body: { state: next } } as never, ctx);
  await expect(change('paused')).resolves.toMatchObject({
    flow: { managed: 'welcome', state: 'paused' },
  });
  await expect(change('on')).resolves.toMatchObject({ flow: { managed: 'welcome', state: 'on' } });
  expect(refresh).toHaveBeenCalledTimes(2);
  await expect(
    start?.handler(
      { body: { flow: flow.id, subject: { kind: 'contact', id: 'ana' } } } as never,
      ctx,
    ),
  ).rejects.toMatchObject({ status: 409 });
});
