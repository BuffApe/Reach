import { uuidv7 } from '@buffcore/db';
import type { Actor, App } from '@buffcore/server';
import { takeFromProvider } from './messages.ts';
import type { LineKind } from './vocabulary.ts';

/**
 * A provider's key as the receive door knows it: scoped to `channels` alone, acting for one workspace.
 * It is the only caller the door lets in (a signed-in member is refused), and the key itself needs
 * BuffCore's `api-keys` feature, which a later change turns on with the provider's own signature check
 * (C-096, C-098).
 */
export const providerFor = (accountId: string): Actor => ({
  kind: 'machine',
  id: uuidv7(),
  intakeOf: 'channels',
  accountId,
});

/**
 * The inbound simulator, for development and tests: what a provider would post (an email arriving, or a
 * report on a send), taken by the same path a provider's call takes (`takeFromProvider`), with nothing
 * leaving the process and no door in between, since a development product has no provider key yet.
 * Answers what the door would: stored, updated or ignored.
 */
export async function simulateReceive(
  app: App,
  accountId: string,
  payload: Record<string, unknown>,
  kind: LineKind = 'email',
) {
  const ctx = { ...app.ctx({ actor: providerFor(accountId) }), extension: 'channels' };
  const status = await takeFromProvider(ctx, accountId, kind, payload);
  await ctx.em.flush();
  return status;
}

/**
 * One email arriving on a workspace's line: `to` is the line's address and `from` whoever wrote. It may
 * come with its HTML, its attachments and the provider's checks, as a provider's post would (C-112).
 */
export const simulateInbound = (
  app: App,
  accountId: string,
  mail: {
    to: string;
    from: string;
    subject?: string;
    body: string;
    html?: string;
    files?: { name: string; type?: string; bytes: number }[];
    checks?: { spam?: boolean; virus?: boolean; sender?: 'confirmed' | 'unconfirmed' };
    inReplyTo?: string;
    references?: string[];
  },
) => simulateReceive(app, accountId, { type: 'message', ...mail });
