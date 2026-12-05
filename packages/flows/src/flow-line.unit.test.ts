import type { Ctx } from '@buffcore/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { defaultLine } from './default-line.ts';
import { type Line, lineFor } from './flow-line.ts';
import { want } from './flow-step.ts';

vi.mock('./flow-step.ts', () => ({ want: vi.fn() }));

const line = (id: string, over: Partial<Line> = {}): Line => ({
  id,
  kind: 'email',
  capabilities: 'texts',
  status: 'active',
  personal: false,
  ready: true,
  ...over,
});
const ctx = {} as Ctx;
const listing = (...items: Line[]) => vi.mocked(want).mockResolvedValue({ done: { items } });

beforeEach(() => vi.resetAllMocks());

it('sends on a line that reaches anyone and is nobody’s own, not the newest shared address', async () => {
  // As the desk seed lists them, newest first: the shared address writes only to its owner (Q7).
  listing(line('shared', { ready: false }), line('maya-own', { personal: true }), line('hello'));
  await expect(lineFor(ctx, 'email')).resolves.toEqual({ done: 'hello' });
});

it('keeps the line a template names, and today’s choice when no line reaches anyone', async () => {
  listing(line('shared', { ready: false }), line('hello'));
  await expect(lineFor(ctx, 'email', 'shared')).resolves.toEqual({ done: 'shared' });
  listing(line('shared', { ready: false }), line('maya-own', { personal: true }));
  await expect(lineFor(ctx, 'email')).resolves.toEqual({ done: 'shared' });
  // A paused line is never chosen, even when it would reach anyone.
  listing(line('paused', { status: 'paused' }), line('shared', { ready: false }));
  await expect(lineFor(ctx, 'email')).resolves.toEqual({ done: 'shared' });
});

it('takes the first when a listing says nothing of readiness', () => {
  expect(defaultLine([{ id: 'a' }, { id: 'b' }] as Line[])?.id).toBe('a');
  expect(defaultLine([])).toBeUndefined();
});
