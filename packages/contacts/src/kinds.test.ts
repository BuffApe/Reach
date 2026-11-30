// @vitest-environment node
// What a person is to the business (C-115): one kind each, none reads as New, a member's choice is
// never overwritten, Reach's suggestion only waits, and a kind changes nothing about consent. The
// clock is fixed where a time is written. Made-up people only.
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContactEntity } from './entity.ts';
import { kindFromCell, peopleOf, readRow } from './import-people.ts';
import migration from './migrations/0008-kind.ts';
import { exportContacts } from './privacy.ts';
import extension from './server.ts';
import { identity, seedMembers } from './test/members.ts';
import { KINDS } from './vocabulary.ts';

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  // contacts reads her own Stripe account (C-110), so its grant names Stripe's hosts and place.
  extensions: {
    contacts: {
      package: 'contacts-extension',
      reads: ['contact'],
      hosts: ['connect.stripe.com', 'api.stripe.com'],
      places: ['api.stripe.com'],
    },
  },
});

const SAM = '01928c6e-0000-7000-8000-0000000000a1';
const WES = '01928c6e-0000-7000-8000-0000000000a3';
const NOON = new Date('2026-11-22T12:00:00Z');

interface Person {
  id: string;
  kind: string | null;
  suggestion: { kind: string; why: string; at: string } | null;
  consent: { channel: string; state: string }[];
  tags: string[];
}

describe('kinds of people', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
    });
    await seedMembers(t, [
      { userId: member.id, role: 'owner' },
      { userId: SAM, role: 'teammate' },
      { userId: WES, role: 'watcher' },
    ]);
  });
  afterAll(async () => t?.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOON);
  });
  afterEach(() => vi.useRealTimers());

  const base = '/v1/ext/contacts';
  const as = (id: string) => ({ ...member, id });
  const call = (
    method: 'GET' | 'POST' | 'DELETE',
    url: string,
    who: object | null = member,
    payload?: object,
  ) =>
    t.server.inject({
      method,
      url,
      headers: who ? actAs(who as never) : {},
      ...(payload ? { payload } : {}),
    });
  let n = 0;
  /** A made-up person with their own address. */
  const add = async (body: object = {}) => {
    n += 1;
    const made = await call('POST', `${base}/people`, member, {
      email: `kind-${n}@example.com`,
      ...body,
    });
    expect(made.statusCode, made.body).toBe(200);
    return (made.json() as { person: Person; created: boolean }).person;
  };
  const read = async (id: string) =>
    ((await call('GET', `${base}/people/${id}`)).json() as { person: Person }).person;
  const set = (id: string, kind: string | null, who: object | null = member) =>
    call('POST', `${base}/people/${id}/kind`, who, { kind });
  const suggest = (id: string, body: object, who: object | null = member) =>
    call('POST', `${base}/people/${id}/kind/suggestion`, who, body);
  const dismiss = (id: string, who: object | null = member) =>
    call('DELETE', `${base}/people/${id}/kind/suggestion`, who);

  it('starts someone who writes in as New, and one who is typed in as New', async () => {
    const person = await add({ origin: { source: 'signup', detail: 'a form' } });
    expect(person.kind).toBeNull();
    expect(person.suggestion).toBeNull();
    const found = (await call('GET', `${base}/find?id=${person.id}`)).json();
    expect(found.kind).toBeNull();
    expect((await call('GET', `${base}/find?email=nobody@example.com`)).json().kind).toBeNull();
  });

  it('makes someone from Stripe or her own product a customer, never over a member’s choice', async () => {
    const stripe = await add({ origin: { source: 'stripe', detail: 'Stripe' } });
    expect(stripe.kind).toBe('customer');
    const event = await add({ origin: { source: 'events', detail: 'Her product' } });
    expect(event.kind).toBe('customer');
    // Someone already here and New becomes a customer when Stripe brings them.
    const waiting = await add();
    const email = `kind-${n}@example.com`;
    const again = await call('POST', `${base}/people`, member, {
      email,
      origin: { source: 'stripe', detail: 'Stripe' },
    });
    expect((again.json() as { person: Person }).person).toMatchObject({
      id: waiting.id,
      kind: 'customer',
    });
    // A member's choice stays when Stripe brings them again.
    await set(waiting.id, 'investor');
    await call('POST', `${base}/people`, member, {
      email,
      origin: { source: 'stripe', detail: 'Stripe' },
    });
    expect((await read(waiting.id)).kind).toBe('investor');
  });

  it('takes a kind a file gives, for someone who had none, and no other', async () => {
    const filed = await add({ kind: 'supplier' });
    expect(filed.kind).toBe('supplier');
    const email = `kind-${n}@example.com`;
    const over = await call('POST', `${base}/people`, member, { email, kind: 'press' });
    expect((over.json() as { person: Person }).person.kind).toBe('supplier');
    const refused = await call('POST', `${base}/people`, member, {
      email: 'x@example.com',
      kind: 'wizard',
    });
    expect(refused.statusCode).toBe(400);
  });

  it('lets an owner and a teammate pick any of the nine kinds, or New again, and nobody else', async () => {
    const person = await add();
    for (const kind of KINDS) {
      const done = await set(person.id, kind, as(SAM));
      expect(done.statusCode, done.body).toBe(200);
      expect((done.json() as { person: Person }).person.kind).toBe(kind);
    }
    const none = await set(person.id, null);
    expect((none.json() as { person: Person }).person.kind).toBeNull();
    const watcher = await set(person.id, 'investor', as(WES));
    expect(watcher.statusCode).toBe(403);
    expect(watcher.json().messageKey).toBe('contacts.errors.watcher');
    expect((await set(person.id, 'investor', null)).statusCode).toBe(401);
    expect((await set(person.id, 'wizard')).statusCode).toBe(400);
    expect((await read(person.id)).kind).toBeNull();
  });

  it('says not found for someone who is not here, or is in another workspace', async () => {
    expect((await set(uuidv7(), 'investor')).statusCode).toBe(404);
    const em = t.app.orm.em.fork();
    const elsewhere = em.create(ContactEntity, {
      accountId: uuidv7(),
      fullName: 'Not Hers',
      originSource: 'signup',
      originDetail: '',
      originAt: NOON,
      zone: 'UTC',
      zoneFrom: 'business',
      kind: null,
      suggestedKind: null,
      suggestedWhy: '',
      suggestedAt: null,
      mergedIntoId: null,
      createdAt: NOON,
    });
    await em.flush();
    expect((await set(elsewhere.id, 'investor')).statusCode).toBe(404);
    expect((await suggest(elsewhere.id, { kind: 'press' })).statusCode).toBe(404);
    expect((await dismiss(elsewhere.id)).statusCode).toBe(404);
    expect((await call('GET', `${base}/kinds?ids=${elsewhere.id}`)).json().items).toEqual([]);
  });

  it('only sorts: what they agreed to, their address and their tags stay as they were', async () => {
    const person = await add({ tags: ['beta user'] });
    await call('POST', `${base}/people/${person.id}/consent`, member, {
      channel: 'email',
      state: 'agreed',
      source: 'owner',
    });
    const before = await read(person.id);
    await set(person.id, 'investor');
    const after = await read(person.id);
    expect(after.consent).toEqual(before.consent);
    expect(after.consent[0]).toMatchObject({ channel: 'email', state: 'agreed' });
    expect(after.tags).toEqual(['beta user']);
    expect({ ...after, kind: null }).toEqual({ ...before, kind: null });
  });

  describe('Reach’s suggestion', () => {
    it('waits on a member with why and when, and never sets the kind', async () => {
      const person = await add();
      const made = await suggest(person.id, {
        kind: 'candidate',
        why: 'Sent a portfolio and asked about starting in January.',
      });
      expect(made.statusCode, made.body).toBe(200);
      const waiting = (made.json() as { person: Person }).person;
      expect(waiting.kind).toBeNull();
      expect(waiting.suggestion).toEqual({
        kind: 'candidate',
        why: 'Sent a portfolio and asked about starting in January.',
        at: '2026-11-22T12:00:00.000Z',
      });
      expect((await read(person.id)).kind).toBeNull();
      // A newer guess replaces it.
      vi.setSystemTime(new Date('2026-11-22T13:30:00Z'));
      await suggest(person.id, { kind: 'advisor' });
      expect((await read(person.id)).suggestion).toEqual({
        kind: 'advisor',
        why: '',
        at: '2026-11-22T13:30:00.000Z',
      });
    });

    it('is taken by a member’s pick, and undoing the pick brings it back exactly', async () => {
      const person = await add();
      await suggest(person.id, { kind: 'candidate', why: 'Asked about the designer role.' });
      const taken = (await set(person.id, 'candidate')).json() as { person: Person };
      expect(taken.person).toMatchObject({ kind: 'candidate', suggestion: null });
      const undone = (await set(person.id, null)).json() as { person: Person };
      expect(undone.person).toMatchObject({
        kind: null,
        suggestion: { kind: 'candidate', why: 'Asked about the designer role.' },
      });
    });

    it('is thrown away by a dismiss, and a dismiss with nothing waiting changes nothing', async () => {
      const person = await add();
      await suggest(person.id, { kind: 'press', why: 'Writes for a newsletter.' });
      const gone = (await dismiss(person.id)).json() as { person: Person };
      expect(gone.person).toMatchObject({ kind: null, suggestion: null });
      expect(
        ((await dismiss(person.id)).json() as { person: Person }).person.suggestion,
      ).toBeNull();
      await set(person.id, 'partner');
      expect(((await dismiss(person.id)).json() as { person: Person }).person.kind).toBe('partner');
    });

    it('leaves someone a member already sorted as they are', async () => {
      const person = await add({ kind: 'investor' });
      const made = await suggest(person.id, { kind: 'candidate', why: 'Mentioned a job.' });
      expect((made.json() as { person: Person }).person).toMatchObject({
        kind: 'investor',
        suggestion: null,
      });
      await set(person.id, null);
      expect((await read(person.id)).suggestion).toBeNull();
    });

    it('is refused for a watcher, too long, or not a kind; and a watcher may not dismiss', async () => {
      const person = await add();
      expect((await suggest(person.id, { kind: 'press' }, as(WES))).statusCode).toBe(403);
      expect((await suggest(person.id, { kind: 'press' }, null)).statusCode).toBe(401);
      expect((await suggest(person.id, { kind: 'wizard' })).statusCode).toBe(400);
      expect((await suggest(person.id, { kind: 'press', why: 'x'.repeat(301) })).statusCode).toBe(
        400,
      );
      await suggest(person.id, { kind: 'press' });
      expect((await dismiss(person.id, as(WES))).statusCode).toBe(403);
      expect((await read(person.id)).suggestion?.kind).toBe('press');
    });
  });

  describe('People and the inbox ask', () => {
    it('lists by kind, New for the ones nobody sorted, and says which kinds somebody is', async () => {
      const a = await add({ tags: ['kinds-list'] });
      const b = await add({ tags: ['kinds-list'] });
      const c = await add({ tags: ['kinds-list'] });
      await set(a.id, 'investor');
      await set(b.id, 'investor');
      const by = async (query: string) =>
        (await call('GET', `${base}/people?tag=kinds-list&${query}`)).json() as {
          items: { id: string; kind: string | null }[];
          total: number;
        };
      const investors = await by('kind=investor');
      expect(investors.total).toBe(2);
      expect(investors.items.map((x) => x.id).sort()).toEqual([a.id, b.id].sort());
      expect(investors.items.every((x) => x.kind === 'investor')).toBe(true);
      const fresh = await by('kind=new');
      expect(fresh.items.map((x) => x.id)).toEqual([c.id]);
      expect(fresh.items[0]?.kind).toBeNull();
      expect((await by('kind=press')).total).toBe(0);
      expect((await call('GET', `${base}/people?kind=wizard`)).statusCode).toBe(400);
      const summary = (await call('GET', `${base}/summary`)).json() as { kinds: string[] };
      // The picker's order, with New last.
      const order: string[] = [...KINDS, 'new'];
      expect(summary.kinds).toEqual(order.filter((k) => summary.kinds.includes(k)));
      expect(summary.kinds.at(-1)).toBe('new');
      expect(summary.kinds).toContain('investor');
    });

    it('says the kind of each person asked about, as the one a merged person became', async () => {
      const kept = await add();
      const other = await add({ kind: 'partner' });
      const stranger = await add();
      await set(stranger.id, 'press');
      await call('POST', `${base}/people/${kept.id}/merge`, member, { otherId: other.id });
      const ids = [kept.id, other.id, stranger.id, uuidv7(), 'not-an-id', kept.id].join(',');
      const answered = (await call('GET', `${base}/kinds?ids=${ids}`, as(WES))).json() as {
        items: { id: string; kind: string | null }[];
      };
      expect(answered.items).toEqual([
        { id: kept.id, kind: 'partner' },
        { id: other.id, kind: 'partner' },
        { id: stranger.id, kind: 'press' },
      ]);
      expect((await call('GET', `${base}/kinds?ids=`)).statusCode).toBe(400);
      expect((await call('GET', `${base}/kinds?ids=${kept.id}`, null)).statusCode).toBe(401);
    });
  });

  describe('a merge', () => {
    it('gives someone nobody sorted the kind of the record merged in, and undo puts it back', async () => {
      const kept = await add();
      const other = await add({ kind: 'investor' });
      const merged = await call('POST', `${base}/people/${kept.id}/merge`, member, {
        otherId: other.id,
      });
      const { person, merge } = merged.json() as { person: Person; merge: { mergeId: string } };
      expect(person.kind).toBe('investor');
      const undone = await call('POST', `${base}/merges/${merge.mergeId}/undo`, member, {});
      expect((undone.json() as { person: Person }).person.kind).toBeNull();
      expect((await read(other.id)).kind).toBe('investor');
    });

    it('keeps the kept person’s own kind', async () => {
      const kept = await add({ kind: 'advisor' });
      const other = await add({ kind: 'investor' });
      const merged = await call('POST', `${base}/people/${kept.id}/merge`, member, {
        otherId: other.id,
      });
      const { merge } = merged.json() as { merge: { mergeId: string } };
      expect(((merged.json() as { person: Person }).person as Person).kind).toBe('advisor');
      await call('POST', `${base}/merges/${merge.mergeId}/undo`, member, {});
      expect((await read(kept.id)).kind).toBe('advisor');
    });

    it('undoes a merge written before kinds, which had no kind kept', async () => {
      const kept = await add();
      const other = await add({ kind: 'press' });
      const merged = (
        await call('POST', `${base}/people/${kept.id}/merge`, member, { otherId: other.id })
      ).json() as { merge: { mergeId: string } };
      const em = t.app.orm.em.fork();
      await em.execute(
        `update contacts_merge set moved = jsonb_set(moved, '{kept}', (moved->'kept') - 'kind') where id = ?`,
        [merged.merge.mergeId],
      );
      await call('POST', `${base}/merges/${merged.merge.mergeId}/undo`, member, {});
      expect((await read(kept.id)).kind).toBeNull();
    });
  });

  describe('a spreadsheet’s kind column', () => {
    const FILE = [
      'E-mail,Full name,Relationship',
      'kinds.a@example.com,Ada Investor,Investors',
      'kinds.b@example.com,Ben Supplier,SUPPLIER',
      'kinds.c@example.com,Cy Unknown,friend of a friend',
      'kinds.d@example.com,Di Blank,',
    ].join('\n');

    it('is read in any case or as a plural; what is not a kind leaves them New', async () => {
      const made = await call('POST', `${base}/imports`, member, { file: 'kinds.csv', text: FILE });
      const id = (made.json() as { import: { id: string } }).import.id;
      const matched = await call('POST', `${base}/imports/${id}/match`, member, {
        header: 'Relationship',
        field: 'kind',
      });
      expect(matched.statusCode, matched.body).toBe(200);
      const started = await call('POST', `${base}/imports/${id}/start`, member, {
        answer: 'unsure',
      });
      expect(started.statusCode, started.body).toBe(200);
      await drainJobs(t.app);
      const found = async (email: string) =>
        (await call('GET', `${base}/find?email=${email}`)).json() as { kind: string | null };
      expect((await found('kinds.a@example.com')).kind).toBe('investor');
      expect((await found('kinds.b@example.com')).kind).toBe('supplier');
      expect((await found('kinds.c@example.com')).kind).toBeNull();
      expect((await found('kinds.d@example.com')).kind).toBeNull();
    });

    it('reads a kind from a cell, and the first row of a person that has one', () => {
      expect(kindFromCell(' Investor ')).toBe('investor');
      expect(kindFromCell('PARTNERS')).toBe('partner');
      expect(kindFromCell('press')).toBe('press');
      expect(kindFromCell('')).toBeNull();
      expect(kindFromCell('new')).toBeNull();
      const now = new Date('2026-11-22T12:00:00Z');
      const mapping = ['email', 'kind'] as const;
      const rows = [
        readRow(['same@example.com', ''], 1, mapping, now),
        readRow(['SAME@example.com', 'advisor'], 2, mapping, now),
      ];
      expect(peopleOf(rows).map((one) => one.kind)).toEqual(['advisor']);
    });
  });

  it('is in the account’s export, and its migration goes back and forward and sorts what was there', async () => {
    const person = await add({ kind: 'investor' });
    await suggest((await add()).id, { kind: 'press', why: 'Writes for a paper.' });
    const out = await exportContacts(t.app.ctx(), {
      accountId: member.accountIds?.[0] as string,
      anonymousId: 'anon',
    } as never);
    const people = out.json['contacts/people.json'] as {
      id: string;
      kind: string | null;
      suggestion: { kind: string; why: string; at: string | null } | null;
    }[];
    expect(people.find((one) => one.id === person.id)?.kind).toBe('investor');
    expect(people.find((one) => one.suggestion?.why === 'Writes for a paper.')?.suggestion).toEqual(
      {
        kind: 'press',
        why: 'Writes for a paper.',
        at: '2026-11-22T12:00:00.000Z',
      },
    );
    expect(people.find((one) => !one.suggestion && one.kind === null)).toBeDefined();

    // Back: the columns go. Forward: people who came from Stripe or her events are customers, the
    // rest have none.
    const em = t.app.orm.em.fork();
    await em.execute(migration.down);
    const columns = (name: string) =>
      em.execute(
        `select column_name from information_schema.columns where table_name = 'contacts_contact' and column_name = ?`,
        [name],
      );
    for (const name of ['kind', 'suggested_kind', 'suggested_why', 'suggested_at']) {
      expect(await columns(name), name).toEqual([]);
    }
    const ids = { stripe: uuidv7(), events: uuidv7(), signup: uuidv7(), spreadsheet: uuidv7() };
    const account = uuidv7();
    for (const [source, id] of Object.entries(ids)) {
      await em.execute(
        `insert into contacts_contact (id, account_id, full_name, origin_source, origin_detail, origin_at, zone, zone_from, created_at)
         values (?, ?, ?, ?, '', now(), 'UTC', 'business', now())`,
        [id, account, source, source],
      );
    }
    await em.execute(migration.up);
    const kinds = await em.execute<{ full_name: string; kind: string | null }[]>(
      `select full_name, kind from contacts_contact where account_id = ? order by full_name`,
      [account],
    );
    expect(kinds).toEqual([
      { full_name: 'events', kind: 'customer' },
      { full_name: 'signup', kind: null },
      { full_name: 'spreadsheet', kind: null },
      { full_name: 'stripe', kind: 'customer' },
    ]);
    expect(await columns('suggested_why')).toEqual([{ column_name: 'suggested_why' }]);
    // The columns' own checks refuse a word that is not a kind.
    await expect(
      em.execute(`update contacts_contact set kind = 'wizard' where account_id = ?`, [account]),
    ).rejects.toThrow();
    await em.execute('delete from contacts_contact where account_id = ?', [account]);
  });
});
