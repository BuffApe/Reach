// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  MINIMAL,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConsentEntity, ImportJobEntity, ImportRowEntity } from './entity.ts';
import { runImport } from './import-run.ts';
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

const SAM = '01928c6e-0000-7000-8000-0000000000a1';
const WES = '01928c6e-0000-7000-8000-0000000000a3';
const NOBODY = '01928c6e-0000-7000-8000-0000000000ee';

const members = [
  { userId: member.id, role: 'owner' },
  { userId: SAM, role: 'teammate' },
  { userId: WES, role: 'watcher' },
];

/** Made-up people: Priya is in twice, Hana asked to stop elsewhere, one row has no email. */
const BETA = [
  'E-mail,Full name,Mobile no.,Joined,Newsletter',
  'priya.nair@example.com,Priya Nair,+1 415 555 0114,2026-10-03,yes',
  'PRIYA.NAIR@example.com,P. Nair,,,',
  'marcus.bell@example.com,Marcus Bell,,2026-10-04,',
  'hana.okafor@example.com,Hana Okafor,,2026-10-05,yes',
  ',No Address,,,yes',
  'tomas.rivera@example.com,Tomas Rivera,+1 305 555 0160,,no',
  'lena.haugen@example.com,Lena Haugen,,,unsubscribed',
  'omar.haddad@example.com,Omar Haddad,,,maybe',
].join('\n');

interface View {
  id: string;
  status: string;
  file: string;
  emailFound: boolean;
  tag: string;
  columns: { header: string; sample: string; field: string }[];
  review: {
    rows: number;
    people: number;
    merged: number;
    unusable: { row: number; reason: string }[];
    said: number;
    blank: number;
  };
  answer: string | null;
  where: string;
  result: { agreed: number; waiting: number } | null;
}
interface Standing {
  id: string;
  name: string;
  consent: { channel: string; state: string; source: string | null; evidence: string | null }[];
  tags: string[];
}

describe('importing a spreadsheet', () => {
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
  const as = (id: string) => ({ ...member, id });
  const call = (method: 'GET' | 'POST', url: string, who: object = member, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const open = async (text = BETA, file = 'beta-users.csv') => {
    const made = await call('POST', `${base}/imports`, member, { file, text });
    expect(made.statusCode, made.body).toBe(200);
    return (made.json() as { import: View }).import;
  };
  const start = (id: string, body: object = {}, who: object = member) =>
    call('POST', `${base}/imports/${id}/start`, who, body);
  const finish = async (id: string, body: object = {}) => {
    const started = await start(id, body);
    expect(started.statusCode, started.body).toBe(200);
    await drainJobs(t.app);
    return ((await call('GET', `${base}/imports/${id}`)).json() as { import: View }).import;
  };
  const people = async () =>
    (
      (await call('GET', `${base}/people?limit=100`)).json() as {
        items: { id: string; name: string; email: string; tags: string[] }[];
      }
    ).items;
  const standing = async (email: string) => {
    const [found] = (await people()).filter((person) => person.email === email);
    expect(found, email).toBeDefined();
    const read = await call('GET', `${base}/people/${found?.id}`);
    const { person } = read.json() as { person: Standing };
    return { ...person, email: (found as { email: string }).email };
  };
  const said = async (email: string, channel = 'email') =>
    (await standing(email)).consent.find((row) => row.channel === channel);

  it('reads the file, guesses the columns as the approved screen shows them, and counts what it would do', async () => {
    const view = await open();
    expect(view).toMatchObject({ status: 'matching', file: 'beta-users.csv', emailFound: true });
    expect(view.tag).toBe('beta user');
    expect(view.columns).toEqual([
      { header: 'E-mail', sample: 'priya.nair@example.com', field: 'email' },
      { header: 'Full name', sample: 'Priya Nair', field: 'name' },
      { header: 'Mobile no.', sample: '+1 415 555 0114', field: 'phone' },
      { header: 'Joined', sample: '2026-10-03', field: 'none' },
      { header: 'Newsletter', sample: 'yes', field: 'consent' },
    ]);
    // Eight rows: Priya twice (one person), one with no address; six people. Two said yes
    // (Priya and Hana), two said no or stop, and two did not answer (Marcus, and Omar's "maybe").
    expect(view.review).toEqual({
      rows: 8,
      people: 6,
      merged: 1,
      unusable: [{ row: 6, reason: 'noEmail' }],
      said: 2,
      blank: 2,
    });
    expect(view.result).toBeNull();
    // Reading a file adds nobody.
    expect(await people()).toEqual([]);
  });

  it('lets her fix a column, and a meaning belongs to one column', async () => {
    const view = await open();
    const fixed = await call('POST', `${base}/imports/${view.id}/match`, member, {
      header: 'Joined',
      field: 'consent',
    });
    expect(fixed.statusCode, fixed.body).toBe(200);
    const after = (fixed.json() as { import: View }).import;
    const field = (header: string) => after.columns.find((c) => c.header === header)?.field;
    expect(field('Joined')).toBe('consent');
    expect(field('Newsletter')).toBe('none');
    // Nobody answered in the Joined column that a yes could read.
    expect(after.review.said).toBe(0);

    const none = await call('POST', `${base}/imports/${view.id}/match`, member, {
      header: 'E-mail',
      field: 'none',
    });
    expect((none.json() as { import: View }).import).toMatchObject({
      emailFound: false,
      review: { people: 0 },
    });
  });

  it('refuses a column that is not there, an import with no email column, and one with nobody in it', async () => {
    const view = await open();
    const wrong = await call('POST', `${base}/imports/${view.id}/match`, member, {
      header: 'Nope',
      field: 'email',
    });
    expect(wrong.statusCode).toBe(400);
    expect(wrong.body).toContain('not in the file');

    const odd = await open('Contact,Who\nPriya Nair <priya.nair@example.com>,Beta', 'old-list.csv');
    expect(odd.emailFound).toBe(false);
    const noColumn = await start(odd.id);
    expect(noColumn.statusCode).toBe(400);
    expect(noColumn.body).toContain('which column has the email');

    const blanks = await open('Email,Name\n,Ana\nnot-an-email,Bo');
    expect(blanks.review.unusable).toEqual([
      { row: 2, reason: 'noEmail' },
      { row: 3, reason: 'notAnEmail' },
    ]);
    const nobody = await start(blanks.id);
    expect(nobody.statusCode).toBe(400);
    expect(nobody.body).toContain('nobody to bring in');
  });

  it('refuses an empty file and one that is too long', async () => {
    for (const text of ['Email,Name', '\n\n']) {
      const empty = await call('POST', `${base}/imports`, member, { file: 'x.csv', text });
      expect(empty.statusCode).toBe(400);
      expect(empty.body).toContain('no rows');
    }
    const long = `Email\n${'a@example.com\n'.repeat(10_001)}`;
    const big = await call('POST', `${base}/imports`, member, { file: 'x.csv', text: long });
    expect(big.statusCode).toBe(400);
    expect(big.body).toContain('too long');
  });

  it('brings people in with the file as the source of what it says, and everyone else "not yet"', async () => {
    const view = await open();
    const done = await finish(view.id, { answer: 'unsure', where: 'Our beta sign-up page' });
    expect(done).toMatchObject({
      status: 'done',
      answer: 'unsure',
      result: { agreed: 2, waiting: 2 },
    });

    const list = await people();
    expect(list).toHaveLength(6);
    expect(list.every((person) => person.tags.includes('beta user'))).toBe(true);

    // Priya was in the file twice: one person, with her name from the first row.
    const priya = await standing('priya.nair@example.com');
    expect(priya.name).toBe('Priya Nair');
    expect(await said('priya.nair@example.com')).toMatchObject({
      state: 'agreed',
      source: 'import',
      evidence: 'beta-users.csv',
    });
    // A yes in the file is only about email.
    expect(await said('priya.nair@example.com', 'text')).toMatchObject({ state: 'unknown' });
    expect(await said('hana.okafor@example.com')).toMatchObject({ state: 'agreed' });
    expect(await said('tomas.rivera@example.com')).toMatchObject({
      state: 'not-agreed',
      source: 'import',
    });
    // An unsubscribe counts everywhere.
    expect(await said('lena.haugen@example.com')).toMatchObject({ state: 'stopped' });
    expect(await said('lena.haugen@example.com', 'text')).toMatchObject({ state: 'stopped' });
    // Nobody who did not answer is a yes, and "maybe" is not an answer.
    expect(await said('marcus.bell@example.com')).toMatchObject({ state: 'unknown', source: null });
    expect(await said('omar.haddad@example.com')).toMatchObject({ state: 'unknown', source: null });

    const rows = await t.app.orm.em
      .fork()
      .find(ImportRowEntity, { jobId: view.id }, { orderBy: { rowNumber: 'asc' } });
    expect(rows.map((row) => row.problem)).toEqual([
      null,
      null,
      null,
      null,
      'noEmail',
      null,
      null,
      null,
    ]);
    expect(rows[0]?.contactId).toBe(rows[1]?.contactId);
    expect(rows[4]?.contactId).toBeNull();
  });

  it('says yes for the ones who did not answer only when she chooses, with her note', async () => {
    const text =
      'Email,Name,Newsletter\nsol.reyes@example.com,Sol Reyes,\numa.khan@example.com,Uma Khan,yes';
    const view = await open(text, 'launch.csv');
    expect(view.review).toMatchObject({ said: 1, blank: 1 });
    const done = await finish(view.id, { answer: 'yes', where: 'Launch page' });
    expect(done.result).toEqual({ agreed: 2, waiting: 0 });
    expect(await said('sol.reyes@example.com')).toMatchObject({
      state: 'agreed',
      source: 'owner',
      evidence: 'Launch page',
    });
    expect(await said('uma.khan@example.com')).toMatchObject({
      source: 'import',
      evidence: 'launch.csv',
    });
  });

  it('names the file when she says yes without a note', async () => {
    const view = await open('Email\nzed.park@example.com', 'zed.csv');
    expect(view.review).toMatchObject({ people: 1, blank: 1 });
    await finish(view.id, { answer: 'yes' });
    expect(await said('zed.park@example.com')).toMatchObject({
      state: 'agreed',
      source: 'owner',
      evidence: 'zed.csv',
    });
  });

  it('merges into who is already there, keeps a stop on record, and never turns a no into a yes', async () => {
    const add = async (email: string, name: string) =>
      (
        (await call('POST', `${base}/people`, member, { email, name })).json() as {
          person: { id: string };
        }
      ).person.id;
    const say = (id: string, state: string) =>
      call('POST', `${base}/people/${id}/consent`, member, {
        channel: 'email',
        state,
        source: 'reply',
        evidence: 'her reply',
      });
    const stopped = await add('ivy.stone@example.com', 'Ivy Stone');
    await say(stopped, 'stopped');
    const declined = await add('noel.park@example.com', 'Noel Park');
    await say(declined, 'not-agreed');
    const known = await add('kai.moss@example.com', '');
    const before = (await people()).length;

    const text = [
      'Email,Name,Phone,Newsletter',
      'ivy.stone@example.com,Ivy,,yes',
      'noel.park@example.com,Noel,,yes',
      'KAI.MOSS@example.com,Kai Moss,+1 212 555 0172,',
    ].join('\n');
    const done = await finish((await open(text, 'again.csv')).id, {
      answer: 'yes',
      where: 'Our page',
    });

    // Three rows, three people already in the list: nobody was added twice.
    expect((await people()).length).toBe(before);
    expect(await said('ivy.stone@example.com')).toMatchObject({
      state: 'stopped',
      source: 'reply',
    });
    expect(await said('ivy.stone@example.com', 'text')).toMatchObject({ state: 'stopped' });
    expect(await said('noel.park@example.com')).toMatchObject({
      state: 'not-agreed',
      source: 'reply',
    });
    expect(await said('kai.moss@example.com')).toMatchObject({
      state: 'agreed',
      source: 'owner',
      evidence: 'Our page',
    });
    // Only Kai ends at a yes, and nobody is waiting; the stop and the no are neither.
    expect(done.result).toEqual({ agreed: 1, waiting: 0 });

    // The person who was there gets what is new: their name and the tag, one person still.
    const kai = await standing('kai.moss@example.com');
    expect(kai.id).toBe(known);
    expect(kai.name).toBe('Kai Moss');
    expect(kai.tags).toEqual(['beta user']);
    const history = await t.app.orm.em.fork().find(ConsentEntity, { contactId: stopped });
    expect(history.map((row) => row.state)).toEqual(['stopped', 'stopped']);
  });

  it('makes a stop in a file stand over a yes the owner gave, and keeps every address of one person', async () => {
    const add = await call('POST', `${base}/people`, member, {
      email: 'rae.lund@example.com',
      name: 'Rae Lund',
    });
    const { person } = add.json() as { person: { id: string } };
    await call('POST', `${base}/people/${person.id}/consent`, member, {
      channel: 'email',
      state: 'agreed',
      source: 'owner',
      evidence: 'in person',
    });
    // Two rows with one phone number are one person, with both emails.
    const text =
      'Email,Phone,Newsletter\nrae.lund@example.com,+1 415 555 0188,stop\nrae@work.example,415-555-0188,';
    const view = await open(text, 'stops.csv');
    expect(view.review).toMatchObject({ people: 1, merged: 1 });
    await finish(view.id);
    expect(await said('rae.lund@example.com')).toMatchObject({
      state: 'stopped',
      source: 'import',
    });
    expect(await said('rae.lund@example.com', 'text')).toMatchObject({ state: 'stopped' });
    const read = await call('GET', `${base}/people/${person.id}`);
    const values = (
      read.json() as { person: { addresses: { value: string }[] } }
    ).person.addresses.map((a) => a.value);
    expect(values).toEqual(['rae.lund@example.com', 'rae@work.example', '+1 415 555 0188']);
    expect(read.statusCode).toBe(200);
  });

  it('starts once, and a finished or missing import changes nothing', async () => {
    const view = await open('Email\nvic.hart@example.com', 'vic.csv');
    const first = await start(view.id, { answer: 'unsure' });
    expect((first.json() as { import: View }).import.status).toBe('running');
    const again = await start(view.id);
    expect(again.statusCode).toBe(409);
    expect(again.body).toContain('has started');
    const late = await call('POST', `${base}/imports/${view.id}/match`, member, {
      header: 'Email',
      field: 'none',
    });
    expect(late.statusCode).toBe(409);
    await drainJobs(t.app);
    await runImport(t.app.ctx(), view.id);
    await runImport(t.app.ctx(), NOBODY);
    const rows = await t.app.orm.em.fork().count(ConsentEntity, {});
    await runImport(t.app.ctx(), view.id);
    expect(await t.app.orm.em.fork().count(ConsentEntity, {})).toBe(rows);
    const job = await t.app.orm.em.fork().findOneOrFail(ImportJobEntity, { id: view.id });
    expect(job.status).toBe('done');
  });

  it('lets an owner and a teammate import, and nobody else', async () => {
    const view = await open();
    expect((await call('GET', `${base}/imports/${view.id}`, as(SAM))).statusCode).toBe(200);
    const asWatcher = as(WES);
    expect((await call('GET', `${base}/imports/${view.id}`, asWatcher)).statusCode).toBe(403);
    expect(
      (
        await call('POST', `${base}/imports`, asWatcher, {
          file: 'a.csv',
          text: 'Email\na@example.com',
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await call('POST', `${base}/imports/${view.id}/match`, asWatcher, {
          header: 'E-mail',
          field: 'none',
        })
      ).statusCode,
    ).toBe(403);
    expect((await start(view.id, {}, asWatcher)).statusCode).toBe(403);
    const stranger = await call(
      'GET',
      `${base}/imports/${view.id}`,
      as('01928c6e-0000-7000-8000-0000000000fe'),
    );
    expect(stranger.statusCode).toBe(403);
    expect((await call('GET', `${base}/imports/${NOBODY}`)).statusCode).toBe(404);
  });

  it('is part of an account export and goes with a deletion', async () => {
    const people = { accountId: MINIMAL.account.id, userIds: [member.id], subjects: {} };
    const exported = await exportContacts(t.app.ctx(), people);
    expect(exported.json['contacts/imports.json'].length).toBeGreaterThan(0);
    expect(exported.json['contacts/import-rows.json'].length).toBeGreaterThan(0);
    expect(exported.json['contacts/imports.json'][0]).toMatchObject({
      source: 'spreadsheet',
      tag: 'beta user',
    });
    await deleteContacts(t.app.ctx(), { ...people, anonymousId: 'anon' });
    const after = await exportContacts(t.app.ctx(), people);
    expect(Object.values(after.json).every((rows) => rows.length === 0)).toBe(true);
  });
});
