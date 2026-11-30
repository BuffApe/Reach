// @vitest-environment node
import type { Ctx } from '@buffcore/server';
import { beforeEach, expect, it, vi } from 'vitest';
import type { UpdateDelivery } from './delivery-entity.ts';
import { want } from './flow-step.ts';
import { investorMail } from './investor-delivery.ts';
import { investorSender } from './investor-people.ts';
import { frameFor } from './look-frame.ts';
import type { UpdateRow } from './update-entity.ts';

vi.mock('./flow-step.ts', () => ({ want: vi.fn() }));
vi.mock('./investor-people.ts', () => ({ investorSender: vi.fn() }));
vi.mock('./look-frame.ts', async (original) => ({
  ...(await original<typeof import('./look-frame.ts')>()),
  frameFor: vi.fn(),
}));

const person = {
  id: 'contact',
  name: 'Priya Nair',
  email: 'priya@example.test',
  kind: 'investor',
  zone: { name: 'UTC', from: 'file' },
};
const sender = {
  id: 'owner',
  name: 'Maya',
  line: {
    id: 'personal',
    address: 'maya@example.test',
    kind: 'email',
    capabilities: 'both',
    status: 'active',
    personal: true,
  },
};
const copy = { contactId: person.id, lineId: sender.line.id } as UpdateDelivery;
const update = {
  accountId: 'workspace',
  body: 'Hi {first name}, here is our update.',
  subject: 'November news',
  investor: { from: sender.line.address, people: [person] },
} as unknown as UpdateRow;
const ctx = { actor: { id: sender.id }, t: () => 'there' } as unknown as Ctx;
const day = new Date('2026-11-28T14:00:00Z');

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(investorSender).mockResolvedValue(sender);
  vi.mocked(want).mockImplementation(async (_ctx, key) => ({
    done: key === 'contacts.find' ? person : { state: 'unknown' },
  }));
  vi.mocked(frameFor).mockResolvedValue({ signature: null, disclosure: null, address: null });
});

it('fills the name for the one reviewed investor and keeps the owner’s line', async () => {
  expect(await investorMail(ctx, update, copy, day)).toEqual({
    to: person.email,
    body: 'Hi Priya, here is our update.',
  });
  vi.mocked(want).mockResolvedValueOnce({ done: { ...person, zone: null, name: null } });
  expect((await investorMail(ctx, update, copy, day))?.body).toBe('Hi there, here is our update.');
});

it('waits until the end of quiet hours and refuses spam signals in the framed email', async () => {
  expect(await investorMail(ctx, update, copy, new Date('2026-11-28T22:00:00Z'))).toEqual({
    until: new Date('2026-11-29T08:00:00Z'),
  });
  expect(
    await investorMail(ctx, { ...update, body: 'Open https://bit.ly/example' }, copy, day),
  ).toBeNull();
});

it.each([
  { ...person, id: 'merged' },
  { ...person, kind: 'customer' },
  { ...person, email: 'changed@example.test' },
  { ...person, held: true },
])('skips a person whose eligibility changed after review', async (changed) => {
  vi.mocked(want).mockResolvedValueOnce({ done: changed });
  expect(await investorMail(ctx, update, copy, day)).toBeNull();
});

it('skips unavailable contacts, stops and a sender who no longer owns the reviewed line', async () => {
  expect(await investorMail(ctx, update, { ...copy, contactId: 'other' }, day)).toBeNull();
  vi.mocked(want).mockResolvedValueOnce({ missing: 'contacts' });
  expect(await investorMail(ctx, update, copy, day)).toBeNull();
  vi.mocked(want)
    .mockResolvedValueOnce({ done: person })
    .mockResolvedValueOnce({ missing: 'contacts' });
  expect(await investorMail(ctx, update, copy, day)).toBeNull();
  vi.mocked(want)
    .mockResolvedValueOnce({ done: person })
    .mockResolvedValueOnce({ done: { state: 'stopped' } });
  expect(await investorMail(ctx, update, copy, day)).toBeNull();
  vi.mocked(investorSender).mockResolvedValueOnce({ ...sender, id: 'replacement' });
  expect(await investorMail(ctx, update, copy, day)).toBeNull();
  vi.mocked(investorSender).mockResolvedValueOnce({
    ...sender,
    line: { ...sender.line, address: 'changed@example.test' },
  });
  expect(await investorMail(ctx, update, copy, day)).toBeNull();
  vi.mocked(investorSender).mockResolvedValueOnce({ ...sender, line: null });
  expect(await investorMail(ctx, update, copy, day)).toBeNull();
});
