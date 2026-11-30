import { accountMembers, findPeople } from '@buffcore/modules/identity';
import type { Ctx } from '@buffcore/server';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Line } from './flow-line.ts';
import { want } from './flow-step.ts';
import { LayoutEntity, SignatureEntity } from './look-entity.ts';
import { welcomeLine, welcomeLook } from './welcome-look.ts';

vi.mock('@buffcore/modules/identity', async (original) => ({
  ...(await original<typeof import('@buffcore/modules/identity')>()),
  accountMembers: vi.fn(),
  findPeople: vi.fn(),
}));
vi.mock('./flow-step.ts', () => ({ want: vi.fn() }));

const line: Line = {
  id: 'line',
  address: 'hello@TEAM.example',
  ownerId: 'maya',
  kind: 'email',
  status: 'active',
  capabilities: 'texts',
};
const frame = { signature: null, address: 'One Test Street', disclosure: null };

const listings = (...items: (Line & { privateCodes?: boolean; personal?: boolean })[]) => ({
  done: { items } as never,
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(accountMembers).mockResolvedValue([
    { role: 'teammate', userId: 'sam' },
    { role: 'owner', userId: 'maya' },
  ] as never);
});

it('selects a sending line the workspace owner can use', async () => {
  const ctx = {} as Ctx;
  vi.mocked(want).mockResolvedValue(
    listings(
      { ...line, id: 'phone', kind: 'phone' },
      { ...line, id: 'paused', status: 'paused' },
      { ...line, id: 'receive', capabilities: 'receive_only' },
      { ...line, id: 'private', privateCodes: true },
      { ...line, id: 'teammate', ownerId: 'sam', personal: true },
      { ...line, personal: true },
    ),
  );
  await expect(welcomeLine(ctx, 'team')).resolves.toEqual({ done: 'line' });
  vi.mocked(want).mockResolvedValue(listings({ ...line, ownerId: 'sam', personal: true }));
  await expect(welcomeLine(ctx, 'team')).resolves.toEqual({ done: null });
  vi.mocked(accountMembers).mockResolvedValue([]);
  vi.mocked(want).mockResolvedValue(listings({ ...line, id: 'personal', personal: true }, line));
  await expect(welcomeLine(ctx, 'team')).resolves.toEqual({ done: 'line' });
  vi.mocked(want).mockResolvedValue({ missing: 'channels' });
  await expect(welcomeLine(ctx, 'team')).resolves.toEqual({ missing: 'channels' });
});

it('uses the sending domain’s saved layout and keeps a line signature', async () => {
  const findOne = vi.fn().mockResolvedValue({ style: 'bold' });
  const ctx = { em: { findOne } } as unknown as Ctx;
  vi.mocked(want)
    .mockResolvedValueOnce(listings(line))
    .mockResolvedValueOnce({
      done: {
        items: [
          { id: 'other', name: 'other.example' },
          { id: 'domain', name: 'team.example' },
        ],
      } as never,
    });
  const signed = { ...frame, signature: 'The Lumen team' };
  await expect(welcomeLook(ctx, 'team', 'line', signed)).resolves.toEqual({
    frame: signed,
    style: 'bold',
    address: line.address,
  });
  expect(findOne).toHaveBeenCalledOnce();
  expect(findOne).toHaveBeenCalledWith(LayoutEntity, { accountId: 'team', domainId: 'domain' });
  expect(accountMembers).not.toHaveBeenCalled();
});

it('uses the shared layout and the workspace owner’s signature or name', async () => {
  const findOne = vi
    .fn()
    .mockResolvedValueOnce({ style: 'soft' })
    .mockResolvedValueOnce({ body: 'Maya | Lumen' })
    .mockResolvedValue(null);
  const ctx = { em: { findOne } } as unknown as Ctx;
  vi.mocked(want).mockImplementation(async (_ctx, key) =>
    key === 'channels.list_lines' ? listings(line) : { missing: 'channels' },
  );
  vi.mocked(findPeople)
    .mockResolvedValueOnce([{ name: 'Maya Torres' }] as never)
    .mockResolvedValueOnce([]);
  await expect(welcomeLook(ctx, 'team', 'line', frame)).resolves.toMatchObject({
    style: 'soft',
    frame: { signature: 'Maya | Lumen' },
  });
  expect(findOne).toHaveBeenCalledWith(LayoutEntity, { accountId: 'team', domainId: null });
  expect(findOne).toHaveBeenCalledWith(SignatureEntity, {
    accountId: 'team',
    ownerKind: 'person',
    ownerId: 'maya',
  });
  await expect(welcomeLook(ctx, 'team', 'line', frame)).resolves.toMatchObject({
    style: 'plain',
    frame: { signature: 'Maya Torres' },
  });
  await expect(welcomeLook(ctx, 'team', 'line', frame)).resolves.toMatchObject({
    style: 'plain',
    frame,
  });
  vi.mocked(accountMembers).mockResolvedValue([]);
  const { address: _address, ...noAddress } = line;
  vi.mocked(want)
    .mockResolvedValueOnce(listings(noAddress))
    .mockResolvedValueOnce({ done: { items: [] } as never });
  await expect(welcomeLook(ctx, 'team', 'line', frame)).resolves.toEqual({
    style: 'plain',
    frame,
    address: undefined,
  });
});
