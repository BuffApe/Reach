import type { EntityManager } from '@buffcore/db';
import type { Actor, App } from '@buffcore/server';
import { sampleAddress } from '../../../../../prototype/data/topics.ts';
import { intentSample, releaseNote } from '../../../../../prototype/data/update.ts';
import { ask } from './call.ts';

/** The playbook the prototype's journey 4 turns on: a week after someone joins, Reach asks how it is going. */
export const PLAYBOOK = 'welcome';

/**
 * The update that went out the day before (the CSV export, journey 2): she types what she wants to
 * tell people and pastes the release note, the AI writes it (from its fixture), she sets it to go now
 * and approves it. The money is held whole and each person who agreed to Product updates is queued
 * their own copy, sent through the email service the environment has (development writes it to a
 * file); the send runs on the worker once the seed commits.
 *
 * A marketing email goes only with an https unsubscribe link, made from the app's address. Where the
 * app's address is not https (development on localhost), Reach itself holds the update back, so the
 * seed leaves it as the draft she would approve and says so in the log; it does not go round that rule.
 */
export async function makeUpdate(app: App, em: EntityManager, maya: Actor) {
  // A marketing email waits until the business's postal address is saved: it ends every email.
  await ask(app, em, maya, 'flows.set_postal_address', { body: { address: sampleAddress } });
  const started = (await ask(app, em, maya, 'flows.start_update', {
    body: { intent: intentSample, note: releaseNote },
  })) as { update: { id: string } };
  if (!app.env.APE_APP_URL.startsWith('https://')) {
    app.log.warn(
      'The desk seed left the update as a draft: its unsubscribe link needs an https APE_APP_URL.',
    );
    return;
  }
  const params = { id: started.update.id };
  await ask(app, em, maya, 'flows.change_update', { params, body: { when: 'now' } });
  await ask(app, em, maya, 'flows.send_update', { params });
}

/**
 * The welcome email to herself, drafted and sent as in journey 1 (the first sends to her own address
 * need no balance), so Home has nothing left to ask for.
 */
export async function sendFirstEmail(app: App, em: EntityManager, maya: Actor) {
  await ask(app, em, maya, 'reach.draft_first_email', { body: {} });
  await ask(app, em, maya, 'reach.send_first_email', { body: {} });
}

/** The playbook that is on: turned on as she would, with the recipe she was shown. */
export async function turnPlaybookOn(app: App, em: EntityManager, maya: Actor) {
  const { key } = (await ask(app, em, maya, 'contacts.create_event_source', {
    body: { name: 'Lumen Notes' },
  })) as { key: string };
  await ask(app, em, maya, 'contacts.receive_event', {
    body: {
      key,
      name: 'signed_up',
      person: { name: 'Sample signup', email: 'desk-signup@example.com' },
    },
  });
  await ask(app, em, maya, 'flows.set_playbook_state', {
    params: { key: PLAYBOOK },
    body: { state: 'on' },
  });
}
