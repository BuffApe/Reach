// @vitest-environment node
import type { EntityManager } from '@buffcore/db';
import type { App } from '@buffcore/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { makeBuffApeLines } from './buffape-lines.ts';
import { ask } from './call.ts';
import { ownerActor } from './workspace.ts';

const sample = vi.hoisted(() => ({ omitCompany: false, omitLine: '' }));

vi.mock('../../../../../prototype/data/buffape.ts', async (importOriginal) => {
  const data = await importOriginal<typeof import('../../../../../prototype/data/buffape.ts')>();
  return {
    ...data,
    get bxDomains() {
      return sample.omitCompany
        ? data.bxDomains.filter((domain) => domain.id !== 'bx-company')
        : data.bxDomains;
    },
    get bxLines() {
      return data.bxLines.filter((line) => line.local !== sample.omitLine);
    },
  };
});
vi.mock('./call.ts', () => ({ ask: vi.fn() }));

const app = {} as App;
const em = {} as EntityManager;
const route = vi.mocked(ask);

function useDomains(service: 'smtp' | 'ses', status: 'ready' | 'pending' = 'ready') {
  route.mockImplementation(async (_app, _em, _actor, key, input) => {
    switch (key) {
      case 'channels.add_domain':
        return { domain: { id: input?.body?.name, service } };
      case 'channels.check_domain':
        return { domain: { status } };
      case 'channels.add_address':
        return { line: { id: input?.body?.name } };
      case 'channels.add_line':
        return { line: { id: 'signup' } };
    }
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  sample.omitCompany = false;
  sample.omitLine = '';
  useDomains('ses');
});

it.each(['smtp', 'ses'] as const)('sets up the two sample domains with %s', async (service) => {
  useDomains(service);
  await expect(makeBuffApeLines(app, em)).resolves.toEqual({ hello: 'hello', signup: 'signup' });
  const keys = route.mock.calls.map(([, , , key]) => key);
  expect(keys.filter((key) => key === 'channels.receive_here')).toHaveLength(
    service === 'ses' ? 2 : 0,
  );
  expect(route).toHaveBeenCalledWith(app, em, ownerActor, 'channels.add_line', {
    body: {
      kind: 'email',
      address: 'signup@buffape.example',
      purpose: 'social_sign_ups',
      privateCodes: true,
    },
  });
  expect(route).toHaveBeenCalledWith(app, em, ownerActor, 'channels.update_line', {
    params: { id: 'support' },
    body: {
      hours: {
        timezone: 'America/New_York',
        days: expect.arrayContaining([{ day: 1, open: '09:00', close: '17:00' }]),
      },
    },
  });
});

it('stops before making addresses when a domain check has not passed', async () => {
  useDomains('smtp', 'pending');
  await expect(makeBuffApeLines(app, em)).rejects.toThrow(
    'The sample domain buffape.example did not pass.',
  );
  expect(route.mock.calls.map(([, , , key]) => key)).toEqual([
    'channels.add_domain',
    'channels.check_domain',
  ]);
});

it('refuses a sample line on a domain missing from the sample', async () => {
  sample.omitCompany = true;
  await expect(makeBuffApeLines(app, em)).rejects.toThrow(/Missing domain.*sample address sales/);
});

it.each(['hello', 'signup'])('requires the sample %s address for outreach', async (local) => {
  sample.omitLine = local;
  await expect(makeBuffApeLines(app, em)).rejects.toThrow(/needs hello and signup/);
});
