// @vitest-environment node
import type { Ctx } from '@buffcore/server';
import { expect, it, vi } from 'vitest';
import { checkReadyDomain } from './domain-jobs.ts';
import { DomainEntity } from './entity.ts';

const domain = { id: 'domain', accountId: 'workspace', status: 'ready' };

it('ignores a scheduled check whose payload is not a domain ID string', async () => {
  const em = { findOne: vi.fn() };
  await checkReadyDomain.run({ id: domain.id }, { em } as unknown as Ctx);
  expect(em.findOne).not.toHaveBeenCalled();
});

it('skips a domain that stopped being ready before the job ran', async () => {
  const em = { findOne: vi.fn().mockResolvedValue(null), transactional: vi.fn() };
  await checkReadyDomain.run(domain.id, { em } as unknown as Ctx);
  expect(em.findOne).toHaveBeenCalledWith(DomainEntity, { id: domain.id, status: 'ready' });
  expect(em.transactional).not.toHaveBeenCalled();
});

it('skips a domain that was held by another check before the job locked it', async () => {
  const locked = {
    execute: vi.fn(),
    findOne: vi.fn().mockResolvedValue({ ...domain, status: 'wrong' }),
    find: vi.fn(),
  };
  const em = {
    findOne: vi.fn().mockResolvedValue(domain),
    transactional: (run: (tx: typeof locked) => unknown) => run(locked),
  };
  await checkReadyDomain.run(domain.id, { em } as unknown as Ctx);
  expect(locked.findOne).toHaveBeenCalledWith(
    DomainEntity,
    { id: domain.id, accountId: domain.accountId },
    { refresh: true },
  );
  expect(locked.find).not.toHaveBeenCalled();
});
