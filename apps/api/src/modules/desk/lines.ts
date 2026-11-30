import type { EntityManager } from '@buffcore/db';
import type { Actor, App } from '@buffcore/server';
import { own, type Purpose } from '../../../../../prototype/data/lines.ts';
import { workspace } from '../../../../../prototype/data/maya.ts';
import { ask } from './call.ts';

/** Her domain, as the prototype's addresses are on it (`hello@lumennotes.example`). */
export const DOMAIN = 'lumennotes.example';

/** What each address is for, in `channels`' words. */
const PURPOSE: Record<Purpose, 'sales' | 'support' | 'social_sign_ups' | 'founder'> = {
  sales: 'sales',
  support: 'support',
  signups: 'social_sign_ups',
  own: 'founder',
};

/**
 * Her own domain, ready, and her addresses on it in the prototype's order (hello, support and her own
 * name), each through `channels`' routes. The domain's records are found on the fake DNS and the fake
 * email service, as in any development database, so it reads as ready; nothing is asked of a server. The
 * support address keeps its weekday hours.
 */
export async function makeLines(app: App, em: EntityManager, maya: Actor) {
  const added = (await ask(app, em, maya, 'channels.add_domain', { body: { name: DOMAIN } })) as {
    domain: { id: string };
  };
  await ask(app, em, maya, 'channels.check_domain', { params: { id: added.domain.id } });
  for (const line of own) {
    const made = (await ask(app, em, maya, 'channels.add_address', {
      params: { id: added.domain.id },
      body: { name: line.local, purpose: PURPOSE[line.purpose], own: line.id === 'maya' },
    })) as { line: { id: string } };
    if (line.hours.kind !== 'weekdays') continue;
    const { from, to } = line.hours;
    await ask(app, em, maya, 'channels.update_line', {
      params: { id: made.line.id },
      body: {
        hours: {
          timezone: workspace.timeZone,
          days: [1, 2, 3, 4, 5].map((day) => ({ day, open: from, close: to })),
        },
      },
    });
  }
}
