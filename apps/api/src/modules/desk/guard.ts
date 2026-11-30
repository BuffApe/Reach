import type { EntityManager } from '@buffcore/db';
import type { App } from '@buffcore/server';
import { ask } from './call.ts';
import { operatorActor } from './workspace.ts';

/** One service Reach depends on, as `reach.get_providers` says it: only what the guard reads. */
export interface ProviderRow {
  kind: string;
  mode?: 'test' | 'live';
}

/**
 * The desk sends mail: Maya's first email, the update to her beta users. It may load only where that mail
 * goes to the simulator (the test outbox, or files in development), so loading it on staging can never
 * send a real email. A service set up as live, or no word at all on where email goes, refuses it.
 */
export function refuseUnlessSimulated(rows: readonly ProviderRow[]) {
  const out = rows.find((row) => row.kind === 'email-out');
  if (out?.mode !== 'test') {
    throw new Error(
      'This sample sends mail, so it loads only where email goes to the simulator: turn off the live email service (Admin › Services) and run it again.',
    );
  }
}

/** Ask Reach, as its Owner would in the console, where email goes now, and refuse unless it is the simulator. */
export async function requireSimulatedEmail(app: App, em: EntityManager) {
  const { rows } = (await ask(app, em, operatorActor, 'reach.get_providers')) as {
    rows: ProviderRow[];
  };
  refuseUnlessSimulated(rows);
}
