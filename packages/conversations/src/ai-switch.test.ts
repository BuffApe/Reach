// @vitest-environment node
// The AI's one switch as `conversations` reads it (C-032): asked of `knowledge` by key; without it the
// switch reads as on, since the AI is then off for another reason and the inbox works as always.
import { useAction } from '@buffcore/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { switchOf } from './ai-switch.ts';

vi.mock('@buffcore/server', async (original) => ({
  ...(await original<typeof import('@buffcore/server')>()),
  useAction: vi.fn(),
}));

const ctx = {} as never;
const asked = vi.mocked(useAction);
const answer = (done: unknown) => asked.mockResolvedValueOnce({ done } as never);

describe('the AI’s switch, asked of knowledge', () => {
  beforeEach(() => asked.mockReset());

  it('reads on, with nobody and no time, until someone changed it', async () => {
    answer({ on: true, by: null, at: null });
    expect(await switchOf(ctx)).toEqual({ on: true, by: null, at: null });
    expect(asked).toHaveBeenCalledWith(ctx, 'knowledge.ai_state');
  });

  it('reads who switched it off and when', async () => {
    answer({ on: false, by: 'maya', at: '2026-11-26T13:20:00.000Z' });
    expect(await switchOf(ctx)).toEqual({
      on: false,
      by: 'maya',
      at: new Date('2026-11-26T13:20:00.000Z'),
    });
  });

  it('reads on when knowledge is not there', async () => {
    asked.mockResolvedValueOnce({ missing: true } as never);
    expect(await switchOf(ctx)).toEqual({ on: true, by: null, at: null });
  });
});
