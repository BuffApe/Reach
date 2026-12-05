// Why a run stopped before its last step (C-138), read from the step it ended at: a reply, her
// product's event, unsubscribing, or a Decide after a wait; any other end is no stop rule's.
import type { Ctx } from '@buffcore/server';
import { describe, expect, it, vi } from 'vitest';
import type { Run } from './flow-entity.ts';
import { howEnded } from './run-ends.ts';

const at = new Date('2026-11-24T19:48:00Z');
const ended = (id: string, position = 1, endedAt: Date | null = at) =>
  ({ id, state: 'ended', position, endedAt }) as Run;
const step = (runId: string, reason: string, detail: object = {}, position = 1) => ({
  runId,
  position,
  reason,
  detail,
  at: new Date('2026-11-24T19:00:00Z'),
});

describe('how each run ended', () => {
  it('asks nothing when no run ended', async () => {
    const find = vi.fn();
    const ctx = { em: { find } } as unknown as Ctx;
    expect((await howEnded(ctx, 'team', [{ id: 'r', state: 'done' } as Run])).size).toBe(0);
    expect(find).not.toHaveBeenCalled();
  });

  it('reads each stop rule’s end, and leaves out any other', async () => {
    const find = vi
      .fn()
      .mockResolvedValue([
        step('reply', 'stopReply'),
        step('paid', 'stopEvent', { event: 'order_paid' }),
        step('bare', 'stopEvent'),
        step('gone', 'gateSkipped', { why: 'consentStopped' }),
        step('never', 'gateSkipped', { why: 'consentNotAgreed' }),
        step('blank', 'gateSkipped'),
        step('setup', 'decideEnd', { waited: 'setup_done' }),
        step('unopened', 'decideEnd', { unopened: 'yes' }),
        step('elsewhere', 'stopReply', {}, 0),
      ]);
    const ctx = { em: { find } } as unknown as Ctx;
    const runs = [
      'reply',
      'paid',
      'bare',
      'gone',
      'never',
      'blank',
      'setup',
      'unopened',
      'elsewhere',
    ].map((id) => ended(id));
    const found = await howEnded(ctx, 'team', [...runs, ended('undated', 1, null)]);
    expect(Object.fromEntries(found)).toEqual({
      reply: { why: 'replied', event: null, at },
      paid: { why: 'event', event: 'order_paid', at },
      bare: { why: 'event', event: null, at },
      gone: { why: 'unsubscribed', event: null, at },
      setup: { why: 'waited', event: 'setup_done', at },
    });
  });

  it('says when from the step when the run kept no end time', async () => {
    const find = vi.fn().mockResolvedValue([step('undated', 'stopReply')]);
    const ctx = { em: { find } } as unknown as Ctx;
    const found = await howEnded(ctx, 'team', [ended('undated', 1, null)]);
    expect(found.get('undated')?.at).toEqual(new Date('2026-11-24T19:00:00Z'));
  });
});
