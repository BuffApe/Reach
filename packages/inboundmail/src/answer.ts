import { uuidv7 } from '@buffcore/db';
import type { InboundMail } from '@buffcore/modules/notifications';
import { type Ctx, useAction } from '@buffcore/server';
import { parseMail } from './parse.ts';
import { payloadOf } from './payload.ts';

/** The key this extension is granted under. */
export const KEY = 'inboundmail';

/**
 * BuffCore proved a mail and hands it here once, in the transaction that also marks it handled. Read it,
 * then ask `channels` to place it by the addresses it was delivered to. A mail the provider calls a virus
 * is not even read: it is the one thing no one is told about. A mail that cannot be read, or has no
 * sender, is passed over (a retry could not change it). Nothing here logs an address, a subject or words.
 */
export async function answerInbound(ctx: Ctx, mail: InboundMail): Promise<void> {
  if (mail.verdicts.virus === 'fail') {
    ctx.log.info('inbound mail: held out, the provider marked it as a virus');
    return;
  }
  const parsed = await parseMail(mail.raw.bytes());
  const payload = parsed && payloadOf(mail, parsed);
  if (!payload) {
    ctx.log.info('inbound mail: passed over, it could not be read or has no sender');
    return;
  }
  // No signed-in person is behind a mail: it comes as this extension, a `channels` intake actor that
  // acts for no workspace (channels finds the workspace by the line each address belongs to).
  const as = {
    ...ctx,
    extension: KEY,
    actor: { kind: 'machine', id: uuidv7(), intakeOf: 'channels' },
  } as Ctx;
  const answer = await useAction(as, 'channels.take_mail', { body: payload });
  if (!('done' in answer)) ctx.log.warn('inbound mail: channels did not take it');
}
