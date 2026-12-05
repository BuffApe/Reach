// @vitest-environment node
// The name an email carries (C-139): the owner's, the writer's, or the business's from Reach.
import { AppError, type Ctx, useAction } from '@buffcore/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Line } from './entity.ts';
import { senderName } from './sender-name.ts';

vi.mock('@buffcore/server', async (original) => {
  const actual = await original<typeof import('@buffcore/server')>();
  return { ...actual, useAction: vi.fn() };
});
vi.mock('@buffcore/modules/identity', () => ({
  findPeople: vi.fn(async (_em: unknown, ids: string[]) =>
    ids.includes('maya') ? [{ id: 'maya', name: 'Maya Chen' }] : [],
  ),
}));

const ask = vi.mocked(useAction);
const ctx = { em: {} } as unknown as Ctx;
const line = (over: Partial<Line> = {}) =>
  ({ personal: false, ownerId: 'maya', signAs: 'person', ...over }) as Line;
const site = (businessName: string | null) =>
  ask.mockResolvedValue({ done: { profile: businessName === null ? null : { businessName } } });

describe('the sender’s name', () => {
  beforeEach(() => {
    ask.mockReset();
    site('Fernwood');
  });

  it('is the owner’s on someone’s own address, whoever sends and whatever was asked', async () => {
    expect(await senderName(ctx, line({ personal: true }), null, 'Something else')).toBe(
      'Maya Chen',
    );
    expect(await senderName(ctx, line({ personal: true }), { name: 'Maya Chen' }, undefined)).toBe(
      'Maya Chen',
    );
  });

  it('is the writer’s on a shared address that signs as the writer, else the business’s', async () => {
    expect(await senderName(ctx, line(), null, 'Sam at Fernwood')).toBe('Sam at Fernwood');
    expect(await senderName(ctx, line(), null, undefined)).toBe('Fernwood');
    expect(await senderName(ctx, line({ signAs: 'address' }), null, 'Sam at Fernwood')).toBe(
      'Fernwood',
    );
    expect(ask).toHaveBeenCalledWith(ctx, 'reach.get_site', {});
  });

  it('is none when Reach is not there, has no business yet, or refuses', async () => {
    ask.mockResolvedValue({ missing: 'reach.get_site' } as never);
    expect(await senderName(ctx, line(), null, undefined)).toBeNull();
    site(null);
    expect(await senderName(ctx, line(), null, undefined)).toBeNull();
    site('  ');
    expect(await senderName(ctx, line(), null, undefined)).toBeNull();
    ask.mockRejectedValue(new AppError('forbidden'));
    expect(await senderName(ctx, line({ signAs: 'address' }), null, undefined)).toBeNull();
    ask.mockRejectedValue(new Error('down'));
    await expect(senderName(ctx, line(), null, undefined)).rejects.toThrow('down');
  });

  it('falls back to the business when an own address’s owner is not found', async () => {
    expect(await senderName(ctx, line({ personal: true, ownerId: 'ghost' }), null, undefined)).toBe(
      'Fernwood',
    );
  });
});
