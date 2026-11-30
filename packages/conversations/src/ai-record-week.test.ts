import type { Ctx } from '@buffcore/server';
import { expect, it, vi } from 'vitest';
import { weekOf } from './ai-record-week.ts';

it('reports full-period counts and draws only the cents crossed during that period', async () => {
  const rows = { sorted: '3', drafts: '2', sent: '1', handled: '3', week: '7100' };
  const execute = vi
    .fn()
    .mockResolvedValueOnce([{ ...rows, before: '4000' }])
    .mockResolvedValueOnce([{ ...rows, before: '10000' }]);
  const ctx = { em: { execute } } as unknown as Ctx;
  const since = '2026-11-19T05:00:00.000Z';
  expect(await weekOf(ctx, 'workspace', since)).toEqual({
    sorted: 3,
    drafts: 2,
    sent: 1,
    handled: 3,
    costMicros: 7100,
    drawnCents: 1,
  });
  expect((await weekOf(ctx, 'workspace', since)).drawnCents).toBe(0);
});
