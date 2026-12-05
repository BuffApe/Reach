import { AppError, type Ctx } from '@buffcore/server';
import { settleSend } from './cost.ts';
import type { Line } from './flow-line.ts';
import { want } from './flow-step.ts';
import { act } from './flow-system.ts';
import type { Refusal } from './flow-vocabulary.ts';

/** What came of a send: a package not there, `channels` refusing it for good, or it went. */
export type Delivered = { missing: string } | { refused: Refusal } | { messageId?: string };

/**
 * Why `channels` refused: the line is someone's own address (C-113), which only its owner, or someone
 * they said yes to, may send from; a run her product started is neither. Anything else is `other`.
 */
async function refusalOf(ctx: Ctx, lineId: string): Promise<Refusal> {
  const listed = await want<{ items: Line[] }>(ctx, 'channels.list_lines', {
    query: { limit: 100 },
  });
  const line = 'done' in listed ? listed.done.items.find((one) => one.id === lineId) : undefined;
  return line?.personal ? 'ownAddress' : 'other';
}

/**
 * `channels.send`. A refusal is said, not thrown, since sending again would never change it: a 403 to
 * the caller, or BuffCore's seam stopping a run her product started (`refused`, C-135).
 */
async function send(
  ctx: Ctx,
  message: { lineId: string },
): Promise<Delivered | { done: { message?: { id?: string } } }> {
  try {
    const used = await act(ctx, 'channels.send', { body: message });
    if ('done' in used) return { done: used.done as { message?: { id?: string } } };
    if ('stopped' in used && used.stopped === 'refused') {
      return { refused: await refusalOf(ctx, message.lineId) };
    }
    return { missing: 'channels' };
  } catch (error) {
    if (!(error instanceof AppError) || error.status !== 403) throw error;
    return { refused: await refusalOf(ctx, message.lineId) };
  }
}

/**
 * Send through `channels` by key, then settle what the message cost: taken for the people it went to, or given
 * back whole when nothing went. Answers the package that was not there, why it was refused, or nothing when it went.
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
    /** A marketing email's one-click unsubscribe address (C-139). */
    unsubscribe?: string;
  },
  people: readonly string[],
): Promise<Delivered> {
  const sent = await send(ctx, message);
  if (!('done' in sent)) {
    await settleSend(ctx, accountId, ref, []);
    return sent;
  }
  await settleSend(ctx, accountId, ref, people);
  const messageId = sent.done.message?.id;
  return messageId ? { messageId } : {};
}
