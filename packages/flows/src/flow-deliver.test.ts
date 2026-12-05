// A send `channels` refuses for good is said, with why, and its held cost is given back (C-137's first
// task): a 403 to a member, or BuffCore's seam stopping a run her product started.
import { AppError, type Ctx } from '@buffcore/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { settleSend } from './cost.ts';
import { deliver } from './flow-deliver.ts';
import { act } from './flow-system.ts';

vi.mock('./flow-system.ts', () => ({ act: vi.fn() }));
vi.mock('./cost.ts', () => ({ settleSend: vi.fn() }));

const LINE = '01928c6e-0000-7000-8000-0000000000b1';
const ctx = {} as Ctx;
const message = { lineId: LINE, to: 'a@example.test', subject: 'Hi', body: 'Hello' };
/** What `channels.list_lines` answers after the send: the line, someone's own address or not. */
const lines = (personal: boolean) =>
  vi.mocked(act).mockResolvedValueOnce({ done: { items: [{ id: LINE, personal }] } });
const send = () => deliver(ctx, 'account', 'ref', message, ['person']);

describe('deliver', () => {
  beforeEach(() => vi.clearAllMocks());

  it('settles a send that went, and answers its message', async () => {
    vi.mocked(act).mockResolvedValueOnce({ done: { message: { id: 'm1' } } });
    expect(await send()).toEqual({ messageId: 'm1' });
    expect(settleSend).toHaveBeenCalledWith(ctx, 'account', 'ref', ['person']);
    vi.mocked(act).mockResolvedValueOnce({ done: {} });
    expect(await send()).toEqual({});
  });

  it('says a 403 from someone’s own address, or any other, and gives the cost back', async () => {
    const refused = new AppError({
      code: 'forbidden',
      status: 403,
      messageKey: 'channels.errors.sendAsNotAllowed',
    });
    vi.mocked(act).mockRejectedValueOnce(refused);
    lines(true);
    expect(await send()).toEqual({ refused: 'ownAddress' });
    expect(settleSend).toHaveBeenCalledWith(ctx, 'account', 'ref', []);
    vi.mocked(act).mockRejectedValueOnce(refused);
    lines(false);
    expect(await send()).toEqual({ refused: 'other' });
  });

  it('says the seam’s refusal the same way, and any other stop as channels missing', async () => {
    vi.mocked(act).mockResolvedValueOnce({ stopped: 'refused' });
    lines(true);
    expect(await send()).toEqual({ refused: 'ownAddress' });
    vi.mocked(act).mockResolvedValueOnce({ stopped: 'ask_first' });
    expect(await send()).toEqual({ missing: 'channels' });
    vi.mocked(act).mockResolvedValueOnce({ missing: 'channels' });
    expect(await send()).toEqual({ missing: 'channels' });
  });

  it('throws what is not a refusal, so the worker tries again', async () => {
    vi.mocked(act).mockRejectedValueOnce(new AppError({ code: 'internal', status: 500 } as never));
    await expect(send()).rejects.toBeInstanceOf(AppError);
    vi.mocked(act).mockRejectedValueOnce(new Error('down'));
    await expect(send()).rejects.toThrow('down');
  });
});
