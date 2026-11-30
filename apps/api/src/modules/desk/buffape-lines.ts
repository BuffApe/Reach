import type { EntityManager } from '@buffcore/db';
import type { App } from '@buffcore/server';
import { storedPurpose } from 'reach-extension/lines-page';
import {
  type BxDomainId,
  type BxLine,
  bxDomains,
  bxLines,
} from '../../../../../prototype/data/buffape.ts';
import { ask } from './call.ts';
import { ownerActor } from './workspace.ts';

async function makeDomains(app: App, em: EntityManager) {
  const domains = new Map<BxDomainId, { id: string; name: string }>();
  for (const sample of bxDomains) {
    const { domain } = (await ask(app, em, ownerActor, 'channels.add_domain', {
      body: { name: sample.name },
    })) as { domain: { id: string; service: string } };
    const params = { id: domain.id };
    if (domain.service === 'ses') {
      await ask(app, em, ownerActor, 'channels.receive_here', { params, body: { way: 'domain' } });
    }
    const checked = (await ask(app, em, ownerActor, 'channels.check_domain', {
      params,
    })) as { domain: { status: string } };
    if (checked.domain.status !== 'ready')
      throw new Error(`The sample domain ${sample.name} did not pass.`);
    domains.set(sample.id, { id: domain.id, name: sample.name });
  }
  return domains;
}

async function makeLine(
  app: App,
  em: EntityManager,
  sample: BxLine,
  domain: { id: string; name: string },
) {
  const purpose = storedPurpose(sample.purpose);
  // add_line is the route that can mark a line as private for login codes.
  const made = (
    sample.loginCodes
      ? await ask(app, em, ownerActor, 'channels.add_line', {
          body: {
            kind: 'email',
            address: `${sample.local}@${domain.name}`,
            purpose,
            privateCodes: true,
          },
        })
      : await ask(app, em, ownerActor, 'channels.add_address', {
          params: { id: domain.id },
          body: { name: sample.local, purpose, own: Boolean(sample.owner) },
        })
  ) as { line: { id: string } };
  if (sample.hours.kind === 'weekdays') {
    const { from: open, to: close } = sample.hours;
    await ask(app, em, ownerActor, 'channels.update_line', {
      params: { id: made.line.id },
      body: {
        hours: {
          timezone: 'America/New_York',
          days: [1, 2, 3, 4, 5].map((day) => ({ day, open, close })),
        },
      },
    });
  }
  return made.line.id;
}

export async function makeBuffApeLines(app: App, em: EntityManager) {
  const domains = await makeDomains(app, em);
  const ids = new Map<string, string>();
  // BuffCore 0.8.34 can seed the minimal member only, so keep Dalia's line as that member's own.
  for (const sample of bxLines.filter((line) => !line.owner || line.owner === 'bx-dalia')) {
    const domain = domains.get(sample.domain);
    if (!domain) throw new Error(`Missing domain for the sample address ${sample.local}.`);
    ids.set(sample.local, await makeLine(app, em, sample, domain));
  }
  const hello = ids.get('hello');
  const signup = ids.get('signup');
  if (!hello || !signup) throw new Error('The BuffApe sample needs hello and signup.');
  return { hello, signup };
}
