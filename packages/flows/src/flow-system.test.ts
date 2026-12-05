// The seam a product-started flow acts through (C-135), with BuffCore's own calls stood in: which runs
// are the product's, a flow's activation, the context its steps act with, and what a call answers.
import type { Ctx } from '@buffcore/server';
import { runAsFlowSystem, useAction } from '@buffcore/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Flow, Run } from './flow-entity.ts';
import { FLOW_KEYS, SEND_KEYS } from './flow-keys.ts';
import {
  act,
  activate,
  changedSinceOn,
  memberOf,
  productContext,
  systemContext,
  systemJob,
  systemRun,
} from './flow-system.ts';

vi.mock('@buffcore/server', async (original) => ({
  ...(await original<typeof import('@buffcore/server')>()),
  runAsFlowSystem: vi.fn(),
  useAction: vi.fn(),
}));

const flow = (over: Partial<Flow> = {}) =>
  ({
    id: 'flow',
    name: 'Receipt',
    activationId: 'activation',
    activatedBy: 'maya',
    allowedKeys: ['channels.send'],
    ...over,
  }) as Flow;
const run = { id: 'run', accountId: 'team', position: 2 } as Run;
const origin = { em: {}, job: { id: 'job' }, actor: { kind: 'system' } } as unknown as Ctx;

beforeEach(() => vi.resetAllMocks());

describe('a product-started flow', () => {
  it('is a run an event her product sent started, a playbook’s among them', () => {
    for (const ref of ['event:paid:p:t', 'welcome:p', 'nudge:trial:p', 'beta:p']) {
      expect(systemRun({ ref }), ref).toBe(true);
    }
    for (const ref of [null, 'update:round', 'manual']) expect(systemRun({ ref })).toBe(false);
  });

  it('keeps who turned it on, when, and what it may do; and whether it changed since', () => {
    const member = { actor: { kind: 'member', id: 'maya' } } as unknown as Ctx;
    const at = new Date('2026-12-01T10:00:00Z');
    const on = flow({ activationId: null, activatedBy: null });
    activate(member, on, at);
    expect(on).toMatchObject({ activatedBy: 'maya', activatedAt: at, allowedKeys: FLOW_KEYS });
    expect(on.activationId).toMatch(/^[0-9a-f-]{36}$/);
    activate(origin, on, at);
    expect(on.activatedBy).toBeNull();
    expect(changedSinceOn(on)).toBe(false);
    expect(changedSinceOn({ ...on, editedAt: at })).toBe(false);
    expect(changedSinceOn({ ...on, editedAt: new Date('2026-12-02T10:00:00Z') })).toBe(true);
    expect(changedSinceOn({ ...on, activatedAt: null })).toBe(false);
  });

  it('starts only on the worker’s own job, queued by the system', () => {
    expect(systemJob(origin)).toBe(true);
    expect(systemJob({ ...origin, job: undefined } as unknown as Ctx)).toBe(false);
    expect(systemJob({ ...origin, actor: { kind: 'system', accountId: 'team' } } as Ctx)).toBe(
      false,
    );
    expect(systemJob({ ...origin, actor: { kind: 'member', id: 'maya' } } as Ctx)).toBe(false);
  });

  it('acts as the product within its activation, and says a stop as one', async () => {
    expect(systemContext(origin, flow({ activationId: null }), run)).toBeNull();
    const acting = systemContext(origin, flow(), run) as Ctx;
    expect(acting.actor).toEqual({ kind: 'system', accountId: 'team' });
    expect(acting.em).toBe(origin.em);
    expect(memberOf(acting)).toBe('maya');
    expect(
      memberOf(systemContext(origin, flow({ activatedBy: null }), run) as Ctx),
    ).toBeUndefined();
    expect(memberOf({ actor: { kind: 'member', id: 'sam' } } as unknown as Ctx)).toBe('sam');
    expect(memberOf(origin)).toBeUndefined();

    vi.mocked(runAsFlowSystem).mockResolvedValueOnce({ stopped: 'ask_first' } as never);
    expect(await act(acting, 'channels.send', { body: {} })).toEqual({ stopped: 'ask_first' });
    expect(runAsFlowSystem).toHaveBeenCalledWith(
      origin,
      {
        accountId: 'team',
        flow: { id: 'flow', name: 'Receipt', runId: 'run', activationId: 'activation' },
        // Turned on before the mail service was among its keys: a send still reaches it.
        allowed: ['channels.send', 'server.send_mail'],
        stepId: 'p2',
      },
      'channels.send',
      { body: {} },
    );
    vi.mocked(runAsFlowSystem).mockResolvedValueOnce({ message: { id: 'm' } } as never);
    expect(await act(acting, 'channels.send', {})).toEqual({ done: { message: { id: 'm' } } });
    vi.mocked(runAsFlowSystem).mockResolvedValueOnce(null as never);
    expect(await act(acting, 'channels.send', {})).toEqual({ done: null });
    const bare = systemContext(origin, flow({ allowedKeys: null }), run) as Ctx;
    vi.mocked(runAsFlowSystem).mockResolvedValueOnce({ stopped: 'not_allowed', more: 1 } as never);
    expect(await act(bare, 'channels.send', {})).toEqual({
      done: { stopped: 'not_allowed', more: 1 },
    });
    expect(vi.mocked(runAsFlowSystem).mock.calls.at(-1)?.[1]).toMatchObject({ allowed: [] });

    // One turned on now holds it once; one that may not send gets no mail service.
    const now = systemContext(origin, flow({ allowedKeys: [...FLOW_KEYS] }), run) as Ctx;
    const tagOnly = systemContext(origin, flow({ allowedKeys: ['contacts.add_tag'] }), run) as Ctx;
    vi.mocked(runAsFlowSystem).mockResolvedValue({} as never);
    await act(now, 'channels.send', {});
    expect(vi.mocked(runAsFlowSystem).mock.calls.at(-1)?.[1]).toMatchObject({
      allowed: [...FLOW_KEYS],
    });
    await act(tagOnly, 'contacts.add_tag', {});
    expect(vi.mocked(runAsFlowSystem).mock.calls.at(-1)?.[1]).toMatchObject({
      allowed: ['contacts.add_tag'],
    });
    expect(FLOW_KEYS).toContain('server.send_mail');

    vi.mocked(useAction).mockResolvedValueOnce({ missing: 'not_installed' });
    expect(await act(origin, 'contacts.find', {})).toEqual({ missing: 'not_installed' });
  });
});

describe('one email her product asked for (C-137)', () => {
  it('acts as the product, allowed by her key, with only what a send needs', async () => {
    const send = { id: 'send', accountId: 'team', sourceId: 'key', keyBy: 'maya' };
    const acting = productContext(origin, send, { id: 'tpl', name: 'Password reset' });
    expect(acting.actor).toEqual({ kind: 'system', accountId: 'team' });
    expect(memberOf(acting)).toBe('maya');
    expect(
      memberOf(productContext(origin, { ...send, keyBy: null }, { id: 't', name: 'x' })),
    ).toBeUndefined();
    vi.mocked(runAsFlowSystem).mockResolvedValueOnce({ message: { id: 'm' } } as never);
    expect(await act(acting, 'channels.send', {})).toEqual({ done: { message: { id: 'm' } } });
    expect(vi.mocked(runAsFlowSystem).mock.calls.at(-1)?.[1]).toEqual({
      accountId: 'team',
      flow: { id: 'tpl', name: 'Password reset', runId: 'send', activationId: 'key' },
      allowed: [...SEND_KEYS],
      stepId: 'send',
    });
    expect(SEND_KEYS).not.toContain('contacts.add_tag');
  });
});
