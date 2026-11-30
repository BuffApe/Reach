// @vitest-environment node
// Forgetting a person (C-042), across every Reach package at once: she writes in, the AI remembers
// her, the team notes her conversation, the Owner forgets her, and after the run nothing with her ID or
// her address is left in any table of Reach's packages. BuffCore keeps its own records (events, AI
// cost, audit) under the request's one anonymous ID, which its own packages answer for. Made-up people only.
import { uuidv7 } from '@buffcore/db';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { simulateInbound } from 'channels-extension/simulate';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { runForget } from '../../../packages/contacts/src/forget.ts';
import composition from './app.ts';

vi.mock('@buffcore/modules/identity', async (original) => ({
  ...(await original<typeof import('@buffcore/modules/identity')>()),
  signedInWithin: () => true,
}));

const ACCOUNT = member.accountIds?.[0] as string;
const LENA = 'lena.haugen@lena-clients.example';
/** The tables of Reach's own packages: each answers `onDeleteSubject` for its own rows. */
const REACH = /^(contacts|conversations|channels|knowledge|flows|reach|topup)_/;

describe('forgetting a person leaves nothing of theirs (C-042)', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp(composition);
  });
  afterAll(async () => t?.close());

  const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(member),
      ...(payload ? { payload } : {}),
    });
  const ok = async (method: 'GET' | 'POST', url: string, payload?: object) => {
    const res = await call(method, url, payload);
    expect(res.statusCode, `${method} ${url}: ${res.body}`).toBeLessThan(300);
    return res.json();
  };
  const sql = (text: string, params: unknown[] = []) =>
    t.app.orm.em.fork().getConnection().execute<Record<string, unknown>[]>(text, params);

  /** Every place a table of Reach's packages holds this text, as `table.column`. */
  const holders = async (needle: string) => {
    const columns = await sql(
      `select table_name as t, column_name as c from information_schema.columns
        where table_schema = 'public' and data_type in ('uuid', 'text', 'jsonb', 'json', 'character varying')`,
    );
    const found: string[] = [];
    for (const { t: table, c: column } of columns) {
      if (!REACH.test(String(table))) continue;
      const rows = await sql(`select 1 from "${table}" where "${column}"::text ilike ? limit 1`, [
        `%${needle}%`,
      ]);
      if (rows.length) found.push(`${table}.${column}`);
    }
    // information_schema lists columns in no set order, so sort before comparing.
    return found.sort();
  };

  it('holds nothing of hers once the run is over, however many packages held a piece', async () => {
    const { line } = await ok('POST', '/v1/ext/channels/lines', {
      kind: 'email',
      address: 'hello@lena-shop.example',
      purpose: 'support',
    });
    expect(
      await simulateInbound(t.app, ACCOUNT, {
        to: 'hello@lena-shop.example',
        from: LENA,
        subject: 'A question',
        body: 'Do you sell sheds?',
      }),
    ).toBe('stored');
    const found = await ok('GET', `/v1/ext/contacts/find?email=${encodeURIComponent(LENA)}`);
    const id = found.id as string;
    expect(id).toBeTruthy();
    const threads = (await ok('GET', '/v1/ext/conversations/threads?view=all')).items as {
      id: string;
    }[];
    expect(threads).toHaveLength(1);
    await ok('POST', `/v1/ext/conversations/threads/${threads[0]?.id}/notes`, {
      text: 'Lena Haugen is a gardener',
    });
    await ok('POST', '/v1/ext/knowledge/items', {
      type: 'memory',
      subjectId: id,
      text: 'Lena likes sheds',
      source: 'test',
    });
    expect(line.id).toBeTruthy();

    // Before: her ID and her address are in several packages' tables.
    const before = await holders(id);
    expect(before.map((where) => where.split('.')[0])).toEqual(
      expect.arrayContaining([
        'contacts_contact',
        'contacts_address',
        'conversations_thread',
        'knowledge_memory',
      ]),
    );
    expect(await holders(LENA)).toEqual(
      expect.arrayContaining(['contacts_address.address_text', 'channels_message.peer']),
    );

    // What the screen would say a forget takes, as every package answers it.
    const read = await ok('GET', `/v1/ext/contacts/privacy/people/${id}`);
    expect(read.holds).toMatchObject({
      addresses: 1,
      conversations: 1,
      messages: 1,
      notes: 1,
      memories: 1,
    });
    expect(read.person.name || read.person.email).toBeTruthy();
    // Counting changed nothing.
    expect(await holders(id)).toEqual(before);

    // The Owner forgets her. She is out of People at once; her conversation is still there until the day.
    const asked = await ok('POST', `/v1/ext/contacts/privacy/people/${id}/forget`);
    expect(asked.status).toBe('waiting');
    expect((await ok('GET', '/v1/ext/contacts/summary')).total).toBe(0);
    expect((await ok('GET', '/v1/ext/conversations/count')).total).toBe(1);

    await sql(`update contacts_forget set hold_until = now() - interval '1 second' where id = ?`, [
      asked.id,
    ]);
    await runForget(t.app.ctx(), asked.id);

    // After: nothing with her ID or her address, in any table of Reach's packages.
    expect(await holders(id)).toEqual([]);
    expect(await holders(LENA)).toEqual([]);
    expect(await holders('lena.haugen')).toEqual([]);
    const proof = (await ok('GET', '/v1/ext/contacts/privacy/forgets')).items[0];
    expect(proof).toMatchObject({ status: 'done', person: null });
    expect(proof.removed).toMatchObject({
      addresses: 1,
      conversations: 1,
      messages: 1,
      notes: 1,
      memories: 1,
    });
    expect((await ok('GET', '/v1/ext/conversations/count')).total).toBe(0);
    // The one code that stays is a hash: it matches the address it is given, and says nothing else.
    const kept = await sql('select code from contacts_kept');
    expect(kept).toHaveLength(1);
    expect(JSON.stringify(kept)).not.toContain('lena');
    // Mail from her address again is turned away at the door: no person, no conversation.
    expect(
      await simulateInbound(t.app, ACCOUNT, {
        to: 'hello@lena-shop.example',
        from: LENA,
        subject: 'Hello again',
        body: 'Anyone there?',
      }),
    ).not.toBe('stored');
    expect((await ok('GET', '/v1/ext/contacts/summary')).total).toBe(0);
    void uuidv7;
  });
});
