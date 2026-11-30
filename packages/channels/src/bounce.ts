import { type Ctx, sendMail } from '@buffcore/server';
import type { Domain } from './entity.ts';

/** Senders no one reads and a reply to would only loop: a mail daemon, a no-reply address. */
const NOBODY = /^(mailer-daemon|postmaster|no-?reply|do-?not-?reply|bounces?)([+._-]|@)/i;

/**
 * Tell a sender that no one has the address they wrote to (C-101): a plain mail back, from the
 * service's own address, saying so and nothing else. It goes only to a sender the provider could
 * confirm and did not call spam or a virus, and never to a mail daemon or a no-reply address, so a
 * forged sender is never written to and two machines never answer each other. Returns whether it
 * went.
 */
export async function bounceTo(
  ctx: Ctx,
  domain: Domain,
  address: string,
  mail: { from: string; checks?: { spam?: boolean; virus?: boolean; sender?: string } | undefined },
): Promise<boolean> {
  const from = mail.from.trim().toLowerCase();
  const plain = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from);
  const trusted = mail.checks?.sender === 'confirmed' && !mail.checks.spam && !mail.checks.virus;
  if (!plain || !trusted || NOBODY.test(from)) return false;
  const text = ctx.t('channels.inbound.bounceBody', { address });
  await sendMail(ctx.app, {
    to: from,
    subject: ctx.t('channels.inbound.bounceSubject'),
    html: `<p>${text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)}</p>`,
    text,
    template: 'channels.bounce',
    account: domain.accountId,
  });
  return true;
}
