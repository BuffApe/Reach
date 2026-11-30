import type { Ctx } from '@buffcore/server';
import { settleSend } from './cost.ts';
import { want } from './flow-step.ts';

/**
 * Send through `channels` by key, then settle what the message cost: taken for the people it went to, or given
 * back whole when nothing went. Answers the package that was not there, or nothing when it went.
 */
export async function deliver(
  ctx: Ctx,
  accountId: string,
  ref: string,
  message: {
    lineId: string;
    to: string;
    subject: string;
    body: string;
    personId?: string;
    layoutStyle?: 'plain' | 'bold' | 'soft';
    deliveryRef?: string;
  },
  people: readonly string[],
): Promise<{ missing: string } | { messageId?: string }> {
  const sent = await want<{ message: { id?: string } }>(ctx, 'channels.send', { body: message });
  if ('missing' in sent) {
    await settleSend(ctx, accountId, ref, []);
    return sent;
  }
  await settleSend(ctx, accountId, ref, people);
  const messageId = sent.done.message?.id;
  return messageId ? { messageId } : {};
}
