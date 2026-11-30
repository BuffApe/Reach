import type { EntityManager } from '@buffcore/db';
import type { App } from '@buffcore/server';
import { siteProfile } from '../../../../../prototype/data/maya.ts';
import { people } from '../../../../../prototype/data/people.ts';
import { ask } from './call.ts';
import { requireSimulatedEmail } from './guard.ts';
import { makeLines } from './lines.ts';
import { receiveDesk } from './mail.ts';
import { makePeople } from './people.ts';
import { makeUpdate, sendFirstEmail, turnPlaybookOn } from './update.ts';
import { ownerActor, requireWorkspace } from './workspace.ts';

/** What her website says, as the AI reads it (the site's own words, no contact details). */
const SITE_TEXT = `${siteProfile.businessName}. ${siteProfile.line} Works offline. Free for your first 200 notes, then $4 a month.`;

/** Whether the desk is already loaded: the first person of her list is in. */
async function loaded(app: App, em: EntityManager) {
  const [first] = people;
  const found = (await ask(app, em, ownerActor, 'contacts.find', {
    query: { email: first?.email },
  })) as { id: string | null };
  return found.id !== null;
}

/**
 * `desk`: Maya's Lumen Notes with her working day in it, for development and staging (`pnpm ape seed`,
 * then `pnpm ape seed desk`). It fills BuffCore's `minimal` account, so its owner is that account's
 * member (plan/requests/seed-member.md: Maya and Sam come back when BuffCore can seed them). What the AI
 * understood from her site (which draws her first cent), her domain and addresses, her people, the mail
 * on them (sorted and drafted by the AI from its fixtures once this commits), an update that went out and
 * a playbook that is on, all through the product's own routes, as that owner, on the fakes and
 * simulators: no live provider, no key, nobody real.
 *
 * It refuses in production, and unless email goes to the simulator. Where it is loaded already (the
 * first person of her list is in) a second run changes nothing.
 */
export async function seedDesk(em: EntityManager, app: App) {
  // BuffCore's `ape seed` already refuses in production; this is the same refusal, for any other way in.
  if (app.env.APE_ENV === 'production')
    throw new Error('The desk seed is never run in production.');
  await requireWorkspace(em);
  await requireSimulatedEmail(app, em);
  if (await loaded(app, em)) return;
  await ask(app, em, ownerActor, 'reach.read_site', { body: { text: SITE_TEXT } });
  await makeLines(app, em, ownerActor);
  await sendFirstEmail(app, em, ownerActor);
  await makePeople(app, em, ownerActor);
  await receiveDesk(app, em);
  await makeUpdate(app, em, ownerActor);
  await turnPlaybookOn(app, em, ownerActor);
}
