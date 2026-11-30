import type { EntityManager } from '@buffcore/db';
import type { App } from '@buffcore/server';
import { makeBuffApeLines } from './buffape-lines.ts';
import {
  makeBuffApeContact,
  makeBuffApeNewsletter,
  makeBuffApeReceipt,
} from './buffape-outreach.ts';
import { BUFFAPE_SITE_TEXT, buffapeReading } from './buffape-sample.ts';
import { ask } from './call.ts';
import { requireSimulatedEmail } from './guard.ts';
import { sendFirstEmail } from './update.ts';
import { ACCOUNT_ID, ownerActor, requireWorkspace } from './workspace.ts';

/** BuffApe’s rehearsal, loaded through the product routes in runSeeds' transaction. */
export async function seedBuffApe(em: EntityManager, app: App) {
  if (app.env.APE_ENV !== 'development' && app.env.APE_ENV !== 'staging') {
    throw new Error('The BuffApe seed runs only in development and staging, never in production.');
  }
  if (app.env.APE_AI_MODE !== 'fixture') {
    throw new Error('The BuffApe seed requires APE_AI_MODE=fixture.');
  }
  await requireWorkspace(em);
  await requireSimulatedEmail(app, em);
  // Serialize overlapping seed runs before reading their completion marker.
  await em.execute('select pg_advisory_xact_lock(hashtext(?))', [ACCOUNT_ID]);
  const { profile } = (await ask(app, em, ownerActor, 'reach.get_site')) as {
    profile: { businessName: string } | null;
  };
  if (profile?.businessName === buffapeReading.businessName) return;
  if (profile) throw new Error('The BuffApe seed needs a fresh minimal workspace.');

  const read = (await ask(app, em, ownerActor, 'reach.read_site', {
    body: { text: BUFFAPE_SITE_TEXT },
  })) as { status: string; profile?: { businessName: string } };
  if (read.status !== 'read' || read.profile?.businessName !== buffapeReading.businessName) {
    throw new Error('The BuffApe site fixture did not return its profile.');
  }
  await sendFirstEmail(app, em, ownerActor);
  const { hello, signup } = await makeBuffApeLines(app, em);
  const person = await makeBuffApeContact(app, em);
  await makeBuffApeNewsletter(app, em, hello);
  await makeBuffApeReceipt(app, em, signup, person);
  // The C-082 starters, triage and check, are always on. Their route refuses changes to them.
}
