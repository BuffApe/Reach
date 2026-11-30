// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, offered } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleFrom } from './roles.ts';
import extension from './server.ts';

// Nothing else is installed: no channels, no contacts, no knowledge, no flows.
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    conversations: {
      package: 'conversations-extension',
      reads: ['content', 'contact'],
      hosts: [],
    },
  },
});

describe('conversations alone', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), extension],
    });
  });
  afterAll(() => t?.close());

  const call = (method: 'GET' | 'POST', url: string, who: object = member, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });

  it('works with nothing else installed: the line has no address to show', async () => {
    for (const key of ['channels.list_lines', 'contacts.find', 'knowledge.record', 'flows.start']) {
      expect(offered(t.app, key)).toBe(false);
    }
    const lineId = uuidv7();
    const opened = await call('POST', '/v1/ext/conversations/open', member, {
      lineId,
      peer: 'sam@example.com',
      body: 'Do you ship?',
    });
    expect(opened.statusCode, opened.body).toBe(200);
    expect(opened.json().thread).toMatchObject({ lineId, lineAddress: null, holder: null });
    const listed = await call('GET', '/v1/ext/conversations/threads?view=unassigned');
    expect(listed.json().items).toHaveLength(1);
    expect(listed.json().items[0].lineAddress).toBeNull();
  });

  it("takes the member's role from the host: the workspace's one member is its owner", async () => {
    const opened = await call('POST', '/v1/ext/conversations/open', member, {
      lineId: uuidv7(),
      peer: 'ana@example.com',
    });
    const id = opened.json().thread.id;
    const taken = await call('POST', `/v1/ext/conversations/threads/${id}/take`, member, {});
    expect(taken.json().thread.holder.memberId).toBe(MINIMAL.member.id);
    // Someone the host does not list as a member of the workspace is not one here either.
    const stranger = await call('GET', '/v1/ext/conversations/threads', {
      ...member,
      id: uuidv7(),
    });
    expect(stranger.statusCode).toBe(403);
  });

  it("reads the host's roles as Q9 does: an owner, a teammate, and a watcher for the rest", () => {
    expect(roleFrom('owner')).toBe('owner');
    expect(roleFrom('teammate')).toBe('teammate');
    expect(roleFrom('watcher')).toBe('watcher');
    // A role this package was not told about reads and adds notes only.
    expect(roleFrom('auditor')).toBe('watcher');
  });
});
