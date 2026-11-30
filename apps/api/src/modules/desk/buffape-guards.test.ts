// @vitest-environment node
import type { EntityManager } from '@buffcore/db';
import type { App } from '@buffcore/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { seedBuffApe } from './buffape.ts';
import { makeBuffApeLines } from './buffape-lines.ts';
import { makeBuffApeNewsletter } from './buffape-outreach.ts';
import { buffapeReading } from './buffape-sample.ts';
import { ask } from './call.ts';
import { ownerActor } from './workspace.ts';

vi.mock('./call.ts', () => ({ ask: vi.fn() }));
vi.mock('./buffape-lines.ts', () => ({ makeBuffApeLines: vi.fn() }));

const route = vi.mocked(ask);
const findOne = vi.fn();
const execute = vi.fn();
const warn = vi.fn();
const em = { findOne, execute } as unknown as EntityManager;

function appWith(env: Partial<App['env']> = {}): App {
  return {
    env: {
      APE_ENV: 'development',
      APE_AI_MODE: 'fixture',
      APE_APP_URL: 'https://reach.example',
      ...env,
    },
    log: { warn },
  } as unknown as App;
}

const simulator = { rows: [{ kind: 'email-out', mode: 'test' }] };
const emptyWorkspace = { profile: null };

beforeEach(() => {
  vi.resetAllMocks();
  findOne.mockResolvedValue({});
  vi.mocked(makeBuffApeLines).mockResolvedValue({ hello: 'hello', signup: 'signup' });
});

it.each(['test', 'production'] as const)(
  'refuses the seed in %s before looking up a workspace',
  async (APE_ENV) => {
    await expect(seedBuffApe(em, appWith({ APE_ENV }))).rejects.toThrow(/development and staging/);
    expect(findOne).not.toHaveBeenCalled();
    expect(route).not.toHaveBeenCalled();
  },
);

it('refuses live AI before looking up a workspace', async () => {
  await expect(seedBuffApe(em, appWith({ APE_AI_MODE: 'live' }))).rejects.toThrow(/fixture/);
  expect(findOne).not.toHaveBeenCalled();
  expect(route).not.toHaveBeenCalled();
});

it('requires the minimal workspace before checking email', async () => {
  findOne.mockResolvedValue(null);
  await expect(seedBuffApe(em, appWith())).rejects.toThrow(/pnpm ape seed.*first/);
  expect(route).not.toHaveBeenCalled();
});

it('refuses live email before taking the seed lock', async () => {
  route.mockResolvedValueOnce({ rows: [{ kind: 'email-out', mode: 'live' }] });
  await expect(seedBuffApe(em, appWith())).rejects.toThrow(/simulator/);
  expect(execute).not.toHaveBeenCalled();
  expect(route).toHaveBeenCalledTimes(1);
});

it('leaves a workspace already loaded with BuffApe alone', async () => {
  route.mockResolvedValueOnce(simulator).mockResolvedValueOnce({ profile: buffapeReading });
  await seedBuffApe(em, appWith());
  expect(route.mock.calls.map(([, , , key]) => key)).toEqual([
    'reach.get_providers',
    'reach.get_site',
  ]);
});

it('refuses to overwrite another workspace profile', async () => {
  route
    .mockResolvedValueOnce(simulator)
    .mockResolvedValueOnce({ profile: { businessName: 'Lumen Notes' } });
  await expect(seedBuffApe(em, appWith())).rejects.toThrow(/fresh minimal workspace/);
  expect(route).toHaveBeenCalledTimes(2);
});

it.each([
  { status: 'unread' },
  { status: 'read' },
  { status: 'read', profile: { businessName: 'Lumen Notes' } },
])('refuses an incomplete or mismatched site fixture (%j)', async (read) => {
  route
    .mockResolvedValueOnce(simulator)
    .mockResolvedValueOnce(emptyWorkspace)
    .mockResolvedValueOnce(read);
  await expect(seedBuffApe(em, appWith())).rejects.toThrow(/site fixture/);
  expect(route).toHaveBeenCalledTimes(3);
  expect(makeBuffApeLines).not.toHaveBeenCalled();
});

it('seeds staging with simulators and starts both outreach sends', async () => {
  const app = appWith({ APE_ENV: 'staging' });
  const answers: Record<string, unknown> = {
    'reach.get_providers': simulator,
    'reach.get_site': emptyWorkspace,
    'reach.read_site': { status: 'read', profile: buffapeReading },
    'contacts.upsert': { person: { id: 'contact' } },
    'flows.start_update': { update: { id: 'update' } },
    'flows.create_template': { template: { id: 'template' } },
    'flows.create_flow': { flow: { id: 'receipt' } },
  };
  route.mockImplementation(async (_app, _em, _actor, key) => answers[key]);

  await seedBuffApe(em, app);

  expect(route).toHaveBeenCalledWith(app, em, ownerActor, 'flows.send_update', {
    params: { id: 'update' },
  });
  expect(route).toHaveBeenCalledWith(app, em, ownerActor, 'flows.start', {
    body: expect.objectContaining({ flow: 'receipt', subject: { kind: 'contact', id: 'contact' } }),
  });
  expect(warn).not.toHaveBeenCalled();
});

it('leaves a newsletter in draft when its unsubscribe URL would use HTTP', async () => {
  const app = appWith({ APE_APP_URL: 'http://localhost:8081' });
  route.mockResolvedValueOnce({}).mockResolvedValueOnce({ update: { id: 'update' } });
  await makeBuffApeNewsletter(app, em, 'hello');
  expect(route.mock.calls.map(([, , , key]) => key)).toEqual([
    'flows.set_postal_address',
    'flows.start_update',
    'flows.change_update',
  ]);
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('unsubscribe'));
});
