import type { EntityManager } from '@buffcore/db';
import type { Actor, App } from '@buffcore/server';
import { sampleAddress } from '../../../../../prototype/data/topics.ts';
import { intentSample, releaseNote } from '../../../../../prototype/data/update.ts';
import { ask } from './call.ts';
import { DOMAIN } from './lines.ts';

/** The playbook the prototype's journey 4 turns on: a week after someone joins, Reach asks how it is going. */
export const PLAYBOOK = 'welcome';

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Whether the app's address makes an unsubscribe link the gate takes (C-139): the gate's own rule. */
export function followable(env: { APE_APP_URL: string; APE_ENV: string }) {
  const url = new URL(env.APE_APP_URL);
  if (url.protocol === 'https:') return true;
  const local = env.APE_ENV === 'development' || env.APE_ENV === 'test';
  return local && url.protocol === 'http:' && LOOPBACK.has(url.hostname);
}

/**
 * The update that went out the day before (the CSV export, journey 2): she types what she wants to
 * tell people and pastes the release note, the AI writes it (from its fixture), she sets it to go now
 * and approves it. The money is held whole and each person who agreed to Product updates is queued
 * their own copy, sent through the email service the environment has (development writes it to a
 * file); the send runs on the worker once the seed commits.
 *
 * A marketing email goes only with an unsubscribe link a person can follow, made from the app's
 * address: https, or in development and tests the app's own http address on this machine (C-139).
 * Anywhere else Reach itself holds the update back, so the seed leaves it as the draft she would
 * approve and says so in the log; it does not go round that rule.
 */
export async function makeUpdate(app: App, em: EntityManager, maya: Actor) {
  // A marketing email waits until the business's postal address is saved: it ends every email.
  await ask(app, em, maya, 'flows.set_postal_address', { body: { address: sampleAddress } });
  const started = (await ask(app, em, maya, 'flows.start_update', {
    body: { intent: intentSample, note: releaseNote },
  })) as { update: { id: string } };
  if (!followable(app.env)) {
    app.log.warn(
      'The desk seed left the update as a draft: its unsubscribe link needs an https APE_APP_URL, or localhost in development.',
    );
    return;
  }
  const params = { id: started.update.id };
  const lineId = await helloLine(app, em, maya);
  await ask(app, em, maya, 'flows.change_update', { params, body: { when: 'now', lineId } });
  await ask(app, em, maya, 'flows.send_update', { params });
}

/** The address an update goes from, as she would pick it: hello@ on her own ready domain. */
export const UPDATE_FROM = `hello@${DOMAIN}`;

/**
 * Her `hello@` line. The draft starts on Reach's shared address, which sends only to herself until
 * her own domain is ready (channels' Q7 rule); hers is, so the update goes from her own address.
 */
async function helloLine(app: App, em: EntityManager, maya: Actor) {
  const listed = (await ask(app, em, maya, 'channels.list_lines', { query: { limit: 100 } })) as {
    items: { id: string; address: string }[];
  };
  const hello = listed.items.find((one) => one.address === UPDATE_FROM);
  if (!hello) throw new Error(`The desk seed needs ${UPDATE_FROM}, made with her domain.`);
  return hello.id;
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
