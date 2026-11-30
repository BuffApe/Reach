import { type Ctx, callerAccountId, forbidden } from '@buffcore/server';
import type { z } from 'zod';
import { adapterFor } from './adapter.ts';
import { bounceTo } from './bounce.ts';
import type { Line } from './entity.ts';
import type { takeMail } from './inbound-mail-contract.ts';
import { landingOf } from './inbound-route.ts';
import { takeFromProvider } from './messages.ts';
import { caughtTest, isKept } from './split-mail.ts';

/**
 * Real mail, placed (C-098). The inbound-mail extension has read it once; here its envelope addresses
 * find the lines it was delivered to (the envelope, because forwarded mail keeps its original `To`),
 * and each line's workspace takes it by C-074's path: `takeFromProvider`, so the virus and spam
 * verdicts, the stop words, the conversation and the unsubscribe check are the ones the simulator
 * plays. BuffCore leaves an intake route open to any key scoped to `channels`, and a workspace's
 * provider key must not post onto another workspace's lines: only the extension's own caller comes
 * in, a `channels` intake actor that acts for no workspace (it chooses the workspace by the line).
 *
 * An address on a domain Reach receives for (C-101) lands on its line, on the subdomain too; one
 * nobody made lands in Shared when the domain's catch-all is on, and otherwise is returned to its
 * sender with a plain bounce.
 */
export async function takeInboundMail(ctx: Ctx, body: z.infer<typeof takeMail.body>) {
  if (ctx.actor?.intakeOf !== 'channels' || callerAccountId(ctx) !== undefined) throw forbidden();
  const { envelopeTo, ...mail } = body;
  const adapter = adapterFor('email');
  const addresses = [
    ...new Set(envelopeTo.flatMap((address) => adapter?.normalize(address) ?? [])),
  ];
  const lines = new Map<string, Line>();
  let bounced = 0;
  for (const address of addresses) {
    // C-117: a route's test mail is caught here, and an address kept at the provider is never claimed.
    if ((await caughtTest(ctx, address, mail.checks)) || (await isKept(ctx, address))) continue;
    const landing = await landingOf(ctx, address);
    if (landing && 'line' in landing) lines.set(landing.line.id, landing.line);
    else if (landing && (await bounceTo(ctx, landing.returned, address, mail))) bounced += 1;
  }
  let taken = 0;
  for (const line of lines.values()) {
    const status = await takeFromProvider(ctx, line.accountId, 'email', {
      type: 'message',
      to: line.address,
      ...mail,
    });
    if (status === 'stored') taken += 1;
  }
  return { lines: taken, ...(bounced > 0 ? { bounced } : {}) };
}
