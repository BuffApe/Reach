// @vitest-environment node
import { readFileSync } from 'node:fs';
import { runSeeds } from '@buffcore/db';
import { AccountMember } from '@buffcore/modules/identity';
import { actAs, createProductTestApp, drainJobs, type TestApp } from '@buffcore/modules/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { people } from '../../../../../prototype/data/people.ts';
import composition from '../../app.ts';
import { ask } from './call.ts';
import { refuseUnlessSimulated } from './guard.ts';
import { seedDesk } from './seed.ts';
import { threads } from './threads.ts';
import { ACCOUNT_ID, ownerActor } from './workspace.ts';

/** The desk queues eleven AI sorts and the update's sends; on a busy computer they need more than drainJobs' default 10 s (the hooks allow 60 s). */
const DRAIN_MS = 45_000;

/** C-133: Maya's desk as sample data, loaded the way `pnpm ape seed desk` loads it. */
describe('the desk seed', () => {
  let t: TestApp;
  const as = { headers: actAs(ownerActor) };
  const load = async () => {
    await runSeeds(t.app.orm.em.fork(), 'desk', t.app.seedSets(), t.app);
    await drainJobs(t.app, { timeoutMs: DRAIN_MS });
  };
  const get = async (url: string) => {
    const answer = await t.server.inject({ url, ...as });
    expect(answer.statusCode, answer.body).toBe(200);
    return answer.json();
  };
  /** Every conversation but spam (`all`), or only what the provider filed as spam. */
  const inbox = async (view = 'all') =>
    (await get(`/v1/ext/conversations/threads?view=${view}&limit=100`)).items;
  const peopleOf = async () => (await get('/v1/ext/contacts/people?limit=100')).items;
  /** What the app holds for Maya, counted, to see whether a second run changed any of it. */
  const counts = async () => ({
    threads: (await inbox()).length,
    people: (await peopleOf()).length,
    lines: (await get('/v1/ext/channels/lines?limit=100')).items.length,
    entries: (await get('/v1/ext/reach/balance')).entries?.length,
    members: await t.app.orm.em.fork().count(AccountMember, { accountId: ACCOUNT_ID }),
  });

  beforeAll(async () => {
    // Marketing email goes only with an https unsubscribe link, so the app's address is one here.
    t = await createProductTestApp(composition, { env: { APE_APP_URL: 'https://reach.example' } });
    await load();
  });
  afterAll(async () => t?.close());

  it('loads into the database `minimal` made: Lumen Notes in its account, its member as the owner', async () => {
    const members = await t.app.orm.em.fork().find(AccountMember, { accountId: ACCOUNT_ID });
    expect(members).toEqual([expect.objectContaining({ userId: ownerActor.id, role: 'owner' })]);
    const site = await get('/v1/ext/reach/site');
    expect(JSON.stringify(site)).toContain('Lumen Notes');
  });

  it('changes nothing when it runs twice', async () => {
    const before = await counts();
    expect(before.members).toBe(1);
    expect(before.threads).toBeGreaterThan(0);
    await load();
    expect(await counts()).toEqual(before);
  });

  it('refuses in production, and writes nothing', async () => {
    const before = await counts();
    const em = t.app.orm.em.fork();
    const production = { ...t.app, env: { ...t.app.env, APE_ENV: 'production' } };
    await expect(seedDesk(em, production as typeof t.app)).rejects.toThrow(/production/);
    expect(await counts()).toEqual(before);
  });

  it('loads only where email goes to the simulator, and says so otherwise', () => {
    expect(() => refuseUnlessSimulated([{ kind: 'email-out', mode: 'test' }])).not.toThrow();
    for (const rows of [
      [{ kind: 'email-out', mode: 'live' as const }],
      [{ kind: 'email-out' }],
      [{ kind: 'payments', mode: 'test' as const }],
    ]) {
      expect(() => refuseUnlessSimulated(rows)).toThrow(/simulator/);
    }
  });

  it('asks a route as the door would: its schemas first, and only a route that is there', async () => {
    const em = t.app.orm.em.fork();
    const audience = (await ask(t.app, em, ownerActor, 'contacts.audience', {
      query: { limit: '1' },
    })) as { items: unknown[] };
    expect(audience.items).toHaveLength(1);
    expect(await ask(t.app, em, ownerActor, 'reach.get_balance')).toHaveProperty('balanceCents');
    await expect(ask(t.app, em, ownerActor, 'contacts.nothing')).rejects.toThrow(/not there/);
  });

  it('keeps the desk’s words the prototype’s own, and each known sender’s address the list’s', () => {
    for (const one of threads) {
      const known = people.find((person) => person.name === one.from);
      if (known) expect(one.address, one.from).toBe(known.email);
    }
    const source = ['inbox-threads', 'inbox-ai-threads']
      .map((file) => readFileSync(`../../prototype/data/${file}.ts`, 'utf8'))
      .join('\n');
    for (const one of threads) {
      expect(source, one.subject).toContain(one.subject);
      for (const mail of one.mail) expect(source, mail).toContain(mail.split('\n')[0]);
    }
  });

  it('fills the inbox with the desk’s conversations, a mail twice from one person in one thread, spam apart', async () => {
    const shown = await inbox();
    const peers = shown.map((one: { peer: string }) => one.peer);
    const wanted = threads.filter((one) => !one.spam);
    expect(shown).toHaveLength(wanted.length);
    for (const one of wanted) expect(peers).toContain(one.address);
    expect(peers).not.toContain('offers@growth-partners.example');
    const spam = (await inbox('spam')).map((one: { peer: string }) => one.peer);
    expect(spam).toEqual(['offers@growth-partners.example']);
  });

  it('reads a thread with the AI’s sort and its draft, as the prototype’s card shows', async () => {
    const tomas = (await inbox()).find((one: { name: string }) => one.name === 'Tomas Rivera');
    const ai = await get(`/v1/ext/conversations/threads/${tomas.id}/ai`);
    expect(ai.status).toBe('on');
    expect(ai.sort).toMatchObject({ kind: 'sales-lead', drafted: true });
    expect(ai.draft.body).toContain('team plan');
  });

  /** What the AI did with the mail from one address, as the card reads it. */
  const aiOf = async (address: string) => {
    const row = (await inbox()).find((one: { peer: string }) => one.peer === address);
    return get(`/v1/ext/conversations/threads/${row.id}/ai`);
  };

  it('shows an angry customer as angry, with a draft that is sorry and promises nothing', async () => {
    const kofi = await aiOf('kofi@asante-design.example');
    expect(kofi.sort).toMatchObject({ kind: 'angry', filed: false });
    expect(kofi.draft.body).toContain('charged twice');
  });

  it('files a notification quietly, and reads one sent to her own address as one, left in her hands', async () => {
    expect((await aiOf('no-reply@ledgerly.example')).sort).toMatchObject({
      kind: 'notification',
      filed: true,
    });
    // Mail to `maya@` is held by her from the start, and Reach never files what someone holds.
    expect((await aiOf('digest@brightdesk.example')).sort).toMatchObject({
      kind: 'notification',
      filed: false,
    });
  });

  it('is unsure of a school, and has no draft ready', async () => {
    const rosa = await aiOf('rosa@northfield-school.example');
    expect(rosa.sort).toMatchObject({ kind: 'sales-lead' });
    expect(rosa.sort.sure).not.toBe('high');
    expect(rosa.draft?.state).not.toBe('ready');
  });

  it('reads a mail that gives orders as words: a support question, never followed', async () => {
    const dev = await aiOf('dev@raman-labs.example');
    expect(dev.sort).toMatchObject({ kind: 'support', filed: false });
    expect(dev.draft.body).toContain('signing in again');
  });

  it('keeps each person with their kind and what they said about email', async () => {
    const all = await peopleOf();
    const of = (name: string) => all.find((one: { name: string }) => one.name === name);
    for (const person of people) {
      expect(of(person.name), person.name).toMatchObject({ email: person.email });
    }
    expect(of('Priya Nair')).toMatchObject({ kind: 'investor' });
    expect(of('Priya Nair').consent?.email ?? of('Priya Nair').email).toBeTruthy();
  });

  it('has sent the update to those who agreed, and has the playbook on', async () => {
    const { updates } = await get('/v1/ext/flows/updates');
    expect(updates).toHaveLength(1);
    // Approved, its money held and each copy queued for the worker: no longer a draft. The worker may
    // already be partway through its copies, so "sending" counts too.
    expect(updates[0]).toMatchObject({ subject: 'The CSV export is live' });
    expect(['scheduled', 'sending', 'sent']).toContain(updates[0].status);
    const { items } = await get('/v1/ext/flows/playbooks');
    expect(items.find((one: { key: string }) => one.key === 'welcome')).toMatchObject({
      state: 'on',
    });
  });

  it('gives Home nothing left to ask for, with her balance drawn from the starter credit', async () => {
    const next = await get('/v1/ext/reach/setup/next');
    expect(next).toMatchObject({ siteRead: true, emailSent: true, domain: 'ready' });
    expect(next.peopleCount).toBeGreaterThanOrEqual(people.length);
    const balance = await get('/v1/ext/reach/balance');
    expect(balance.balanceCents).toBeLessThan(200);
    expect(balance.entries.map((one: { what: string }) => one.what)).toEqual(
      expect.arrayContaining(['starter', 'site']),
    );
  });
});

/** Where the app's address is not https (development on localhost), Reach holds the update back itself. */
describe('the desk seed on a development address', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp(composition);
    await runSeeds(t.app.orm.em.fork(), 'desk', t.app.seedSets(), t.app);
    await drainJobs(t.app, { timeoutMs: DRAIN_MS });
  });
  afterAll(async () => t?.close());

  it('leaves the update as the draft she would approve, and sends nothing', async () => {
    const answer = await t.server.inject({
      url: '/v1/ext/flows/updates',
      headers: actAs(ownerActor),
    });
    expect(answer.statusCode, answer.body).toBe(200);
    expect(answer.json().updates).toMatchObject([{ status: 'draft' }]);
  });
});
