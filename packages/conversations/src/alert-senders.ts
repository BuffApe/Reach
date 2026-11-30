import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { alertMembers } from './alerts.ts';
import type { open } from './contract.ts';
import { lineInfoOf } from './lines.ts';
import type { Caller } from './roles.ts';

/**
 * Mail that comes to someone's own address buzzes them (C-024): the owner of a personal line (C-113),
 * when something new came in on it. A shared address (hello@, support@) buzzes nobody: its mail waits
 * in Unassigned for whoever picks it up.
 */
export async function alertOwnAddress(
  ctx: Ctx,
  caller: Caller,
  body: z.infer<typeof open.body>,
  opened: { thread: { id: string; spam: boolean }; added: boolean },
) {
  // What waits in Spam buzzes nobody (C-112).
  if (!opened.added || body.direction !== 'in' || opened.thread.spam) return;
  const owner = (await lineInfoOf(ctx))?.get(body.lineId)?.personalOwner;
  if (owner) {
    await alertMembers(ctx, caller.accountId, 'mine', [owner], {
      link: `/inbox/${opened.thread.id}`,
    });
  }
}

/**
 * A conversation handed to someone else buzzes them; one a member hands to themselves, and one let go
 * of (no member), do not.
 */
export async function alertHandover(
  ctx: Ctx,
  caller: Caller,
  threadId: string,
  memberId: string | null,
) {
  if (memberId === null || memberId === caller.userId) return;
  await alertMembers(ctx, caller.accountId, 'handed', [memberId], { link: `/inbox/${threadId}` });
}
