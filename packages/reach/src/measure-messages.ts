import type { EventDelivery } from '@buffcore/modules/events';
import type { Ctx, JobDef } from '@buffcore/server';
import {
  alone,
  announce,
  CHANNELS,
  hasSaid,
  MEASURES,
  MESSAGE,
  signedUpAt,
} from './measure-events.ts';

/** The subscriber's name: it runs once for each change in a message's status. */
export const MESSAGES_JOB = 'reach.measure_messages';

/** The first message a workspace sent, and how long after sign-up (seconds; once, never again). */
async function firstMessage(ctx: Ctx, accountId: string, channel: string, at: Date) {
  if (await hasSaid(ctx, MEASURES.firstMessage, accountId)) return;
  const signedUp = await signedUpAt(ctx, accountId);
  if (!signedUp) return;
  const seconds = Math.max(0, Math.round((at.getTime() - signedUp.getTime()) / 1000));
  await announce(ctx, accountId, MEASURES.firstMessage, { seconds, channel }, { at });
}

/**
 * Count a message that went out or came in, once, however often its status changes (a send is
 * `sent`, then `delivered`). Replies per send is the number of one over the number of the other.
 */
async function count(
  ctx: Ctx,
  accountId: string,
  name: string,
  channel: string,
  messageId: string,
) {
  if (await hasSaid(ctx, name, messageId)) return;
  await announce(ctx, accountId, name, { channel }, { about: { type: MESSAGE, id: messageId } });
}

/**
 * Listens to `channels.message_status`, which says a message's workspace, channel, direction and
 * status and never what it said. A message that went out gives the first-message time and a send
 * counted; one that came in gives a reply counted. Safe to run twice: each measure checks first.
 */
export const measureMessages: JobDef = {
  name: MESSAGES_JOB,
  on: 'channels.message_status',
  run: async (given, ctx) => {
    const event = given as EventDelivery;
    const { account, direction, status } = event.props;
    const channel = CHANNELS.find((kind) => kind === event.props.channel);
    const wentOut = direction === 'out' && (status === 'sent' || status === 'delivered');
    const cameIn = direction === 'in' && status === 'received';
    if (typeof account !== 'string' || !channel || !event.subject || !(wentOut || cameIn)) return;
    const { id: messageId } = event.subject;
    await alone(ctx, account, async (own) => {
      if (wentOut) await firstMessage(own, account, channel, new Date(event.at));
      await count(
        own,
        account,
        wentOut ? MEASURES.sendCounted : MEASURES.replyCounted,
        channel,
        messageId,
      );
    });
  },
};
