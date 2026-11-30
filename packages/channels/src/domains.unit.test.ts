// @vitest-environment node
import type { Ctx } from '@buffcore/server';
import { expect, it, vi } from 'vitest';
import { createDomain, isReady } from './domains.ts';
import { DomainEntity, DomainRecordEntity } from './entity.ts';

const domain = {
  id: 'domain',
  accountId: 'workspace',
  name: 'buffape.example',
  status: 'ready',
  service: 'ses',
};

it.each([
  { found: domain, expected: true },
  { found: null, expected: false },
])('looks for a ready domain in the given workspace ($expected)', async ({ found, expected }) => {
  const em = { findOne: vi.fn().mockResolvedValue(found) };
  const ctx = { em } as unknown as Ctx;
  await expect(isReady(ctx, domain.accountId, `hello@${domain.name}`)).resolves.toBe(expected);
  expect(em.findOne).toHaveBeenCalledWith(DomainEntity, {
    accountId: domain.accountId,
    name: domain.name,
    status: 'ready',
  });
});

it('returns a legacy ready domain as stored even when it has no records', async () => {
  const em = { findOne: vi.fn().mockResolvedValue(domain), find: vi.fn().mockResolvedValue([]) };
  const ctx = { em } as unknown as Ctx;
  await expect(createDomain(ctx, domain.accountId, { name: domain.name })).resolves.toMatchObject({
    id: domain.id,
    status: 'ready',
    records: [],
  });
  expect(em.find).toHaveBeenCalledWith(DomainRecordEntity, { domainId: domain.id });
});
