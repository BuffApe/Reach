import type { RouteInput } from '@buffcore/contracts';
import type { EntityManager } from '@buffcore/db';
import type { App } from '@buffcore/server';
import type { start } from 'flows-extension/contract';
import { sampleAddress } from '../../../../../prototype/data/topics.ts';
import { BUFFAPE_UPDATE } from './buffape-sample.ts';
import { ask } from './call.ts';
import { ownerActor } from './workspace.ts';

export async function makeBuffApeContact(app: App, em: EntityManager) {
  const { person } = (await ask(app, em, ownerActor, 'contacts.upsert', {
    body: {
      name: 'Ada Rowan',
      email: 'ada.rowan@example.com',
      tags: ['beta user'],
      zone: 'America/New_York',
    },
  })) as { person: { id: string } };
  for (const topic of [undefined, 'updates']) {
    await ask(app, em, ownerActor, 'contacts.record_consent', {
      params: { id: person.id },
      body: {
        channel: 'email',
        state: 'agreed',
        source: 'import',
        topic,
        evidence: 'BuffApe sample consent',
      },
    });
  }
  return person.id;
}

export async function makeBuffApeNewsletter(app: App, em: EntityManager, lineId: string) {
  await ask(app, em, ownerActor, 'flows.set_postal_address', { body: { address: sampleAddress } });
  const { update } = (await ask(app, em, ownerActor, 'flows.start_update', {
    body: { intent: BUFFAPE_UPDATE },
  })) as { update: { id: string } };
  const params = { id: update.id };
  await ask(app, em, ownerActor, 'flows.change_update', {
    params,
    body: { lineId, topic: 'updates', when: 'now' },
  });
  if (!app.env.APE_APP_URL.startsWith('https://')) {
    app.log.warn(
      'The BuffApe seed left its newsletter as a draft: its unsubscribe link needs an https APE_APP_URL.',
    );
    return;
  }
  await ask(app, em, ownerActor, 'flows.send_update', { params });
}

export async function makeBuffApeReceipt(
  app: App,
  em: EntityManager,
  lineId: string,
  contactId: string,
) {
  const { template } = (await ask(app, em, ownerActor, 'flows.create_template', {
    body: {
      name: 'BuffApe receipt',
      purpose: 'transactional',
      lineId,
      subject: 'Your BuffApe receipt',
      body: 'Hi {first name}, thanks for your order. You paid {order total}.',
    },
  })) as { template: { id: string } };
  const { flow } = (await ask(app, em, ownerActor, 'flows.create_flow', {
    body: {
      name: 'BuffApe receipt',
      steps: [
        {
          kind: 'send',
          settings: { channel: 'email', contentType: 'receipt', template: template.id },
        },
      ],
    },
  })) as { flow: { id: string } };
  await ask(app, em, ownerActor, 'flows.set_flow_state', {
    params: { id: flow.id },
    body: { state: 'on' },
  });
  // F53: a run started by the product has no member to send as.
  await ask(app, em, ownerActor, 'flows.start', {
    body: {
      flow: flow.id,
      subject: { kind: 'contact', id: contactId },
      ref: 'buffape-sample-receipt',
      data: { 'order total': '$24.00' },
    } satisfies RouteInput<typeof start>['body'],
  });
}
