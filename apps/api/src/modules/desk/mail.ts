import type { EntityManager } from '@buffcore/db';
import type { App } from '@buffcore/server';
import { providerFor } from 'channels-extension/simulate';
import { ask } from './call.ts';
import { DOMAIN } from './lines.ts';
import { threads } from './threads.ts';
import { ACCOUNT_ID } from './workspace.ts';

/**
 * Receive the desk's mail as a provider would hand it over: the same door the inbound simulator uses
 * (`channels.receive_from_provider`, as the key scoped to her workspace, which no signed-in member may
 * be), so each mail is kept, its sender made a person with consent unknown (or found, when they are
 * already in her list), and a conversation opened or joined on the line and address, and the AI's sort
 * and draft queued for when the seed commits. `simulateReceive` itself opens a second entity manager
 * that cannot see the seed's rows, so this takes the same route on the seed's own.
 */
export async function receiveDesk(app: App, em: EntityManager) {
  const provider = providerFor(ACCOUNT_ID);
  for (const thread of threads) {
    for (const body of thread.mail) {
      await ask(app, em, provider, 'channels.receive_from_provider', {
        params: { kind: 'email' },
        body: {
          type: 'message',
          to: `${thread.to}@${DOMAIN}`,
          from: thread.address,
          subject: thread.subject,
          body,
          ...(thread.spam ? { checks: { spam: true } } : {}),
        },
      });
    }
  }
}
