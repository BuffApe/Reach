import { type Ctx, callerAccountId, forbidden } from '@buffcore/server';

/**
 * The workspace a provider's call is for. BuffCore leaves an intake route open to a signed-in member as
 * well as to a key scoped to the extension, and a member must not post a message as if a provider sent
 * it (C-074): only a key scoped to `channels` that acts for one workspace comes in. The simulator and
 * the real provider both come this way; the provider's own signature is checked here once it is
 * connected (C-096, C-098).
 */
export function fromProvider(ctx: Ctx): string {
  const accountId = ctx.actor?.intakeOf === 'channels' ? callerAccountId(ctx) : undefined;
  if (!accountId) throw forbidden();
  return accountId;
}
