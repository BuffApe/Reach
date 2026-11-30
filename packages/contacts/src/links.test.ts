// @vitest-environment node
// The pages a business's own people open from an email (C-064): a link for one person and one message,
// choosing topics, stopping everything and taking it back, and the double opt-in. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConsentEntity, ContactEntity } from './entity.ts';
import { PreferenceTokenEntity } from './link-entity.ts';
import migration from './migrations/0006-links.ts';
import { deleteContacts, exportContacts } from './privacy.ts';
import extension from './server.ts';
import { identity, seedMembers } from './test/members.ts';
import { STRIPE_GRANT } from './test/stripe.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: { contacts: STRIPE_GRANT },
});

const WES = '01928c6e-0000-7000-8000-0000000000a3';
const members = [
  { userId: member.id, role: 'owner' },
  { userId: WES, role: 'watcher' },
];

interface Page {
  state: 'open' | 'stopped' | 'expired' | 'unknown';
  business: string;
  email: string;
  days: number;
  topics: {
    key: string;
    name: string | null;
    about: string | null;
    starter: boolean;
    on: boolean;
  }[];
  confirms: string[];
  confirmed: boolean;
}

const MESSAGE = 'message-2026-11-launch';

describe('the pages her people open', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
    });
    await seedMembers(t, members);
  });
  afterAll(async () => t?.close());

  const base = '/v1/ext/contacts';
  const call = (
    method: 'GET' | 'POST' | 'DELETE',
    url: string,
    who: object = member,
    payload?: object,
  ) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  /** Her people sign in to nothing: a page is opened with the token alone. */
  const open = (method: 'GET' | 'POST', token: string, rest = '', payload?: object) =>
    t.server.inject({
      method,
      url: `${base}/pages/${token}${rest}`,
      ...(method === 'POST' ? { payload: payload ?? {} } : {}),
    });
  const page = async (token: string) => {
    const read = await open('GET', token);
    expect(read.statusCode, read.body).toBe(200);
    return read.json() as Page;
  };
  const did = async (what: string, token: string, payload?: object) => {
    const done = await open('POST', token, `/${what}`, payload);
    expect(done.statusCode, done.body).toBe(200);
    return done.json() as Page;
  };
  let n = 0;
  const add = async (name = `Person ${++n}`) => {
    const made = await call('POST', `${base}/people`, member, {
      name,
      email: `link${n}-${(name.split(' ')[0] ?? '').toLowerCase()}@example.com`,
    });
    expect(made.statusCode, made.body).toBe(200);
    return (made.json() as { person: { id: string } }).person.id;
  };
  const say = async (
    id: string,
    state: 'agreed' | 'not-agreed' | 'stopped',
    over: { channel?: 'email' | 'text'; topic?: string; source?: string } = {},
  ) => {
    const said = await call('POST', `${base}/people/${id}/consent`, member, {
      channel: over.channel ?? 'email',
      state,
      source: over.source ?? 'owner',
      evidence: 'beta-users.csv',
      ...(over.topic ? { topic: over.topic } : {}),
    });
    expect(said.statusCode, said.body).toBe(200);
  };
  /** Someone who agreed to email, the newsletter and product updates, as an import would have left them. */
  const agreed = async (name?: string) => {
    const id = await add(name);
    await say(id, 'agreed');
    await say(id, 'agreed', { topic: 'newsletter' });
    await say(id, 'agreed', { topic: 'updates' });
    return id;
  };
  const link = async (id: string, over: object = {}) => {
    const made = await call('POST', `${base}/links`, member, {
      id,
      business: 'Lumen Notes',
      message: MESSAGE,
      ...over,
    });
    expect(made.statusCode, made.body).toBe(200);
    return made.json() as { token: string; path: string; confirmPath: string };
  };
  const may = async (id: string, topic?: string, channel: 'email' | 'text' = 'email') =>
    (
      (
        await call(
          'GET',
          `${base}/can-send?id=${id}&channel=${channel}${topic ? `&topic=${topic}` : ''}`,
        )
      ).json() as { allowed: boolean }
    ).allowed;
  const history = (id: string) =>
    t.app.orm.em
      .fork()
      .find(ConsentEntity, { contactId: id }, { orderBy: { at: 'asc', id: 'asc' } });
  const on = (shown: Page) => shown.topics.filter((x) => x.on).map((x) => x.key);

  describe('the link', () => {
    it("is random, never a person's id, and kept only as a hash", async () => {
      const id = await agreed();
      const made = await link(id);
      expect(made.token).not.toContain(id);
      expect(made.token.length).toBeGreaterThanOrEqual(40);
      expect(made.path).toBe(`/u/${made.token}`);
      expect(made.confirmPath).toBe(`/confirmed/${made.token}`);
      const rows = await t.app.orm.em.fork().find(PreferenceTokenEntity, { contactId: id });
      expect(rows).toHaveLength(1);
      expect(JSON.stringify(rows)).not.toContain(made.token);
      expect(rows[0]?.message).toBe(MESSAGE);
      expect((await link(id)).token).not.toBe(made.token);
    });

    it('is asked for by an owner, not a watcher, and only for her own topics', async () => {
      const id = await agreed();
      const asked = { id, business: 'Lumen Notes', message: MESSAGE, confirms: [] };
      expect((await call('POST', `${base}/links`, { ...member, id: WES }, asked)).statusCode).toBe(
        403,
      );
      const bad = await call('POST', `${base}/links`, member, { ...asked, confirms: ['nope'] });
      expect(bad.statusCode).toBe(400);
      expect((await call('POST', `${base}/links`, member, { ...asked, id: WES })).statusCode).toBe(
        404,
      );
    });
  });

  describe('the page', () => {
    it('shows the business, their address and each topic as it stands, and writes nothing', async () => {
      const id = await agreed('Priya Nair');
      const { token } = await link(id);
      const before = (await history(id)).length;
      const shown = await page(token);
      expect(shown).toMatchObject({
        state: 'open',
        business: 'Lumen Notes',
        days: 90,
        confirms: [],
        confirmed: false,
      });
      expect(shown.email).toMatch(/^link\d+-priya@example\.com$/);
      expect(shown.topics.map((x) => x.key)).toEqual(['newsletter', 'updates', 'offers']);
      expect(on(shown)).toEqual(['newsletter', 'updates']);
      expect((await history(id)).length).toBe(before);
    });

    it('says an unknown link is unknown, the same for every call, and names nobody', async () => {
      const nobody = {
        state: 'unknown',
        business: '',
        email: '',
        topics: [],
        confirms: [],
        confirmed: false,
      };
      const token = 'x'.repeat(43);
      expect(await page(token)).toMatchObject(nobody);
      expect(await did('topics', token, { on: ['offers'] })).toMatchObject(nobody);
      expect(await did('stop', token)).toMatchObject(nobody);
      expect(await did('undo', token)).toMatchObject(nobody);
      expect(await did('confirm', token)).toMatchObject(nobody);
      expect((await open('GET', 'short')).statusCode).toBe(400);
    });

    it('answers for the person a merged record became', async () => {
      const keep = await agreed('Keep Me');
      const gone = await add('Gone Away');
      const { token } = await link(gone);
      const merged = await call('POST', `${base}/people/${keep}/merge`, member, { otherId: gone });
      expect(merged.statusCode, merged.body).toBe(200);
      expect(on(await page(token))).toEqual(['newsletter', 'updates']);
      await did('stop', token);
      expect(await may(keep)).toBe(false);
    });

    it('is unknown when its person is gone', async () => {
      const id = await agreed();
      const { token } = await link(id);
      await t.app.orm.em.fork().nativeDelete(ContactEntity, { id });
      expect((await page(token)).state).toBe('unknown');
    });
  });

  describe('choosing topics', () => {
    it('is honored at once, each change written with the page as its source', async () => {
      const id = await agreed();
      const { token } = await link(id);
      expect(await may(id, 'offers')).toBe(false);
      const saved = await did('topics', token, { on: ['updates', 'offers'] });
      expect(saved.state).toBe('open');
      expect(on(saved)).toEqual(['updates', 'offers']);
      expect(await may(id, 'offers')).toBe(true);
      expect(await may(id, 'newsletter')).toBe(false);
      expect(await may(id, 'updates')).toBe(true);
      const written = (await history(id)).filter((x) => x.source === 'page');
      expect(written.map((x) => [x.channel, x.topic, x.state]).sort()).toEqual([
        ['email', 'newsletter', 'not-agreed'],
        ['email', 'offers', 'agreed'],
      ]);
      expect(written.every((x) => x.evidence === MESSAGE)).toBe(true);
    });

    it('writes nothing when nothing changed, and a yes can be said again after a no', async () => {
      const id = await agreed();
      const { token } = await link(id);
      const before = (await history(id)).length;
      await did('topics', token, { on: ['newsletter', 'updates'] });
      expect((await history(id)).length).toBe(before);
      await did('topics', token, { on: [] });
      expect(await may(id, 'newsletter')).toBe(false);
      await did('topics', token, { on: ['newsletter'] });
      expect(await may(id, 'newsletter')).toBe(true);
    });

    it('takes choosing a topic as a yes to email from someone who had not answered', async () => {
      const id = await add();
      const { token } = await link(id);
      expect(await may(id)).toBe(false);
      await did('topics', token, { on: ['offers'] });
      expect(await may(id)).toBe(true);
      expect(await may(id, 'offers')).toBe(true);
      expect(await may(id, 'newsletter')).toBe(false);
      // Topics counts it as their own answer, on her page.
      const topics = (await call('GET', `${base}/topics`)).json() as {
        topics: { key: string; from: string }[];
      };
      expect(topics.topics.find((x) => x.key === 'offers')?.from).toBe('answers');
    });

    it('refuses a topic that is not hers', async () => {
      const id = await agreed();
      const { token } = await link(id);
      const refused = await open('POST', token, '/topics', { on: ['nope'] });
      expect(refused.statusCode).toBe(400);
    });
  });

  describe('stopping everything', () => {
    it('stops every channel and topic at once, with the page as its source', async () => {
      const id = await agreed();
      await say(id, 'agreed', { channel: 'text' });
      const { token } = await link(id);
      expect(await may(id, 'newsletter')).toBe(true);
      const stopped = await did('stop', token);
      expect(stopped.state).toBe('stopped');
      expect(stopped.topics.every((x) => !x.on)).toBe(true);
      expect(await may(id)).toBe(false);
      expect(await may(id, 'newsletter')).toBe(false);
      expect(await may(id, undefined, 'text')).toBe(false);
      const stops = (await history(id)).filter((x) => x.state === 'stopped');
      expect(stops.map((x) => [x.channel, x.source, x.evidence]).sort()).toEqual([
        ['email', 'page', MESSAGE],
        ['text', 'page', MESSAGE],
      ]);
      expect((await page(token)).state).toBe('stopped');
    });

    it('is not written twice, and a stopped person cannot choose topics from the page', async () => {
      const id = await agreed();
      const { token } = await link(id);
      await did('stop', token);
      const after = (await history(id)).length;
      await did('stop', token);
      expect(await did('topics', token, { on: ['offers'] })).toMatchObject({ state: 'stopped' });
      expect((await history(id)).length).toBe(after);
      expect(await may(id, 'offers')).toBe(false);
    });
  });

  describe('taking a stop back', () => {
    it('gives each channel what they said before, and their topics return with it', async () => {
      const id = await agreed();
      await say(id, 'agreed', { channel: 'text' });
      const { token } = await link(id);
      await did('stop', token);
      const back = await did('undo', token);
      expect(back.state).toBe('open');
      expect(on(back)).toEqual(['newsletter', 'updates']);
      expect(await may(id, 'newsletter')).toBe(true);
      expect(await may(id, undefined, 'text')).toBe(true);
      // Stopping again after taking it back stops again.
      expect((await did('stop', token)).state).toBe('stopped');
      expect(await may(id)).toBe(false);
      // And taking that back too goes to the same place, however many times they change their mind.
      const again = await did('undo', token);
      expect(on(again)).toEqual(['newsletter', 'updates']);
      expect(await may(id, 'updates')).toBe(true);
      expect(await may(id, undefined, 'text')).toBe(true);
    });

    it('reads as a no for a channel they never answered about', async () => {
      const id = await agreed();
      const { token } = await link(id);
      await did('stop', token);
      await did('undo', token);
      const text = (await history(id)).filter((x) => x.channel === 'text');
      expect(text.at(-1)).toMatchObject({ state: 'not-agreed', source: 'page' });
      expect(await may(id, undefined, 'text')).toBe(false);
    });

    it('does not lift a stop the page did not write, whoever asks', async () => {
      const id = await agreed();
      const { token } = await link(id);
      await say(id, 'stopped', { source: 'reply' });
      expect((await page(token)).state).toBe('stopped');
      const after = (await history(id)).length;
      expect((await did('undo', token)).state).toBe('stopped');
      expect((await history(id)).length).toBe(after);
      expect(await may(id)).toBe(false);
    });

    it('does nothing when there is no stop to take back', async () => {
      const id = await agreed();
      const { token } = await link(id);
      const before = (await history(id)).length;
      expect((await did('undo', token)).state).toBe('open');
      expect((await history(id)).length).toBe(before);
    });
  });

  describe('a link that is out of date', () => {
    const old = async (id: string) => {
      const made = await link(id);
      await t.app.orm.em
        .fork()
        .nativeUpdate(
          PreferenceTokenEntity,
          { contactId: id },
          { expiresAt: new Date(Date.now() - 1000) },
        );
      return made.token;
    };

    it('says so, and changes nothing but a stop, which is never refused for age', async () => {
      const id = await agreed();
      const token = await old(id);
      expect((await page(token)).state).toBe('expired');
      const before = (await history(id)).length;
      expect((await did('topics', token, { on: ['offers'] })).state).toBe('expired');
      expect((await did('undo', token)).state).toBe('expired');
      expect((await did('confirm', token)).state).toBe('unknown');
      expect((await history(id)).length).toBe(before);
      expect((await did('stop', token)).state).toBe('stopped');
      expect(await may(id)).toBe(false);
      // Once stopped it still says it is out of date, and taking the stop back is refused.
      expect((await page(token)).state).toBe('expired');
      expect((await did('undo', token)).state).toBe('expired');
      expect(await may(id)).toBe(false);
    });

    it('does not confirm', async () => {
      const id = await add();
      const made = await link(id, { confirms: ['offers'] });
      await t.app.orm.em
        .fork()
        .nativeUpdate(
          PreferenceTokenEntity,
          { contactId: id },
          { expiresAt: new Date(Date.now() - 1000) },
        );
      expect((await did('confirm', made.token)).state).toBe('expired');
      expect(await history(id)).toHaveLength(0);
    });
  });

  describe('the double opt-in', () => {
    it('writes their yes only when the page confirms, never when a link is only opened', async () => {
      const id = await add();
      const made = await link(id, { confirms: ['updates', 'offers', 'updates'] });
      expect((await page(made.token)).confirms).toEqual(['updates', 'offers']);
      expect(await history(id)).toHaveLength(0);
      const done = await did('confirm', made.token);
      expect(done).toMatchObject({ state: 'open', confirmed: true });
      expect(on(done)).toEqual(['updates', 'offers']);
      expect(await may(id, 'updates')).toBe(true);
      expect(await may(id, 'offers')).toBe(true);
      expect(await may(id, 'newsletter')).toBe(false);
      const rows = await history(id);
      expect(rows.every((x) => x.source === 'page' && x.evidence === MESSAGE)).toBe(true);
      expect(rows.map((x) => x.topic).sort()).toEqual([null, 'offers', 'updates']);
    });

    it('writes nothing the second time, and does not undo what they chose since', async () => {
      const id = await add();
      const made = await link(id, { confirms: ['updates', 'offers'] });
      await did('confirm', made.token);
      await did('topics', made.token, { on: ['updates'] });
      const after = (await history(id)).length;
      const again = await did('confirm', made.token);
      expect(again.confirmed).toBe(true);
      expect(on(again)).toEqual(['updates']);
      expect((await history(id)).length).toBe(after);
    });

    it('never overrides a stop', async () => {
      const id = await add();
      await say(id, 'stopped');
      const made = await link(id, { confirms: ['offers'] });
      const after = (await history(id)).length;
      const done = await did('confirm', made.token);
      expect(done).toMatchObject({ state: 'stopped', confirmed: false });
      expect((await history(id)).length).toBe(after);
      expect(await may(id, 'offers')).toBe(false);
    });

    it('is not a confirmation when the link names no topics', async () => {
      const id = await add();
      const made = await link(id);
      expect((await did('confirm', made.token)).state).toBe('unknown');
      expect(await history(id)).toHaveLength(0);
    });

    it('skips a topic she removed since the email went', async () => {
      const id = await add();
      const added = await call('POST', `${base}/topics`, member, { name: 'Beta invites' });
      const key = (added.json() as { topic: { key: string } }).topic.key;
      const made = await link(id, { confirms: [key, 'offers'] });
      await call('DELETE', `${base}/topics/${key}`, member);
      const done = await did('confirm', made.token);
      expect(on(done)).toEqual(['offers']);
    });
  });

  describe('keeping them', () => {
    it('are in the export (never a token) and go with the deletion', async () => {
      const people = { accountId: MINIMAL.account.id, userIds: [member.id], subjects: {} };
      const out = await exportContacts(t.app.ctx(), people);
      const links = out.json['contacts/links.json'] as { message: string; usedAt: string | null }[];
      expect(links.length).toBeGreaterThan(0);
      expect(links.some((x) => x.message === MESSAGE && x.usedAt !== null)).toBe(true);
      const tokens = await t.app.orm.em.fork().find(PreferenceTokenEntity, {});
      expect(tokens.length).toBe(links.length);
      expect(JSON.stringify(out.json)).not.toContain(tokens[0]?.tokenHash);
      await deleteContacts(t.app.ctx(), { ...people, anonymousId: 'anon' });
      expect(await t.app.orm.em.fork().count(PreferenceTokenEntity, {})).toBe(0);
    });

    it('go back and forward with the migration, an answer from a page reading as a reply going back', async () => {
      const em = t.app.orm.em.fork();
      const [id, contact] = [
        '01928c6e-0000-7000-8000-0000000000e1',
        '01928c6e-0000-7000-8000-0000000000e2',
      ];
      await em.execute(
        `insert into contacts_consent (id, account_id, contact_id, channel, state, source, evidence, at, created_at)
         values (?, ?, ?, 'email', 'stopped', 'page', 'm', now(), now())`,
        [id, MINIMAL.account.id, contact],
      );
      await em.execute(migration.down);
      expect(await em.execute('select source from contacts_consent where id = ?', [id])).toEqual([
        { source: 'reply' },
      ]);
      await em.execute(migration.up);
      await em.execute('delete from contacts_consent where id = ?', [id]);
    });
  });
});
