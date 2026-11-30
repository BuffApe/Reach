// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import extension from './server.ts';

// C-130: Reach's team pauses a workspace's sending with `flows` alone installed. Without `reach` there is no address to
// write to, and without `conversations` nobody is pushed; the pause itself holds all the same, and the team still
// can't lift it.
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: { flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] } },
});

const MAYA = MINIMAL.account.id;
const ADMIN = '/v1/ext/flows/admin';

describe('Reach pauses a workspace with flows alone (C-130)', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({ product, modules: [...buffcoreModules(product), extension] });
  });
  afterAll(() => t?.close());

  const call = (method: 'GET' | 'POST', url: string, who: object, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const staff = (action: 'pause' | 'resume', reason = 'Spam traps') =>
    call('POST', `${ADMIN}/workspaces/${MAYA}/sending/${action}`, owner, { reason });

  it('holds the pause, tells no one, and the team can’t lift it', async () => {
    const paused = await staff('pause');
    expect(paused.statusCode, paused.body).toBe(200);
    expect(paused.json()).toMatchObject({ told: 0 });
    // Pausing again only changes the words, and tells no one either.
    expect((await staff('pause', 'Still the traps')).json()).toMatchObject({ told: 0 });
    const tile = await call('GET', '/v1/ext/flows/home-tile', member);
    expect(tile.json()).toEqual({ tile: { kind: 'paused-by-reach' } });
    const lift = await call('POST', '/v1/ext/flows/sending/resume', member, {});
    expect(lift.statusCode, lift.body).toBe(409);
    expect(lift.body).not.toMatch(/traps/);
  });

  it('lets an Owner in the console lift it, once', async () => {
    expect((await staff('resume', 'Fixed')).json()).toEqual({ resumed: true });
    expect((await staff('resume', 'Fixed')).json()).toEqual({ resumed: false });
    const tile = await call('GET', '/v1/ext/flows/home-tile', member);
    expect(tile.json()).toEqual({ tile: null });
  });
});
