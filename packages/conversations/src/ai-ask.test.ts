// @vitest-environment node
// Asking an AI purpose (C-022), with the gateway stood in for: what it answers is used, and everything it
// can't or won't answer leaves the mail as it came; a real error is not hidden.
import { AiInputRejected, AiUnavailable, run } from '@buffcore/modules/ai';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { askAi } from './ai-ask.ts';
import { switchOf } from './ai-switch.ts';

vi.mock('@buffcore/modules/ai', async (original) => ({
  ...(await original<typeof import('@buffcore/modules/ai')>()),
  run: vi.fn(),
}));

// The AI's one switch (C-032) is knowledge's, asked by key: stood in for here.
vi.mock('./ai-switch.ts', () => ({ switchOf: vi.fn() }));

const ctx = {} as never;
const options = { purpose: 'conversations.decide', input: {} };
const asked = vi.mocked(run);
const switched = vi.mocked(switchOf);

describe('asking the AI', () => {
  beforeEach(() => {
    asked.mockReset();
    switched.mockReset();
    switched.mockResolvedValue({ on: true, by: null, at: null });
  });

  it('asks no purpose while the AI is switched off, and leaves the mail as it came', async () => {
    switched.mockResolvedValue({ on: false, by: 'maya', at: new Date() });
    expect(await askAi(ctx, options)).toBeNull();
    expect(asked).not.toHaveBeenCalled();
  });

  it('uses what it answered', async () => {
    asked.mockResolvedValue({
      output: { kind: 'support' },
      status: 'ok',
      fallbackUsed: false,
      callId: 'c',
    });
    expect(await askAi(ctx, options)).toEqual({ kind: 'support' });
  });

  it('has nothing to use when its fallback answered, it had no answer or it refused the input', async () => {
    asked.mockResolvedValueOnce({ output: {}, status: 'error', fallbackUsed: true, callId: 'c' });
    expect(await askAi(ctx, options)).toBeNull();
    asked.mockRejectedValueOnce(new AiUnavailable('no answer'));
    expect(await askAi(ctx, options)).toBeNull();
    asked.mockRejectedValueOnce(new AiInputRejected('an address'));
    expect(await askAi(ctx, options)).toBeNull();
  });

  it('does not hide a real error', async () => {
    asked.mockRejectedValueOnce(new Error('the database is gone'));
    await expect(askAi(ctx, options)).rejects.toThrow('the database is gone');
  });
});
