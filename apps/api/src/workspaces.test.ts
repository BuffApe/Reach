// @vitest-environment node
import { uuidv7 } from '@buffcore/db';
import { Account, AccountMember, User } from '@buffcore/modules/identity';
import {
  actAs,
  createProductTestApp,
  drainJobs,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import type { Actor, BoundRoute } from '@buffcore/server';
import { simulateInbound } from 'channels-extension/simulate';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import composition, { identity } from './app.ts';
import { extensions } from './extensions.gen.ts';

/**
 * C-100: two workspaces never see each other. Workspace A (the seeded member's) calls every route of
 * every Reach extension with workspace B's ids and words; each call must be refused or answer with
 * nothing of B's, and B's rows must be the same afterwards. The routes, the tables and the bodies
 * are read from the extensions themselves, so a route or a table added later is covered with no
 * edit here.
 */

/** Tables that hold no workspace's data on purpose, with why. Every Reach table is a workspace's. */
const GLOBAL_TABLES: Readonly<Record<string, string>> = {
  // BuffCore's payments (C-094): the ids of Stripe's events it has applied, so none is applied twice.
  // An id and a time; whose payment it was is in its own tables, which do carry the account.
  payments_events: "Stripe's event ids already applied, with no workspace's data",
  // The ready-made playbooks (C-033): the same recipes for every workspace, with no one's words in them.
  // A workspace's own playbook is a flow (`flows_flow.playbook`), which does carry the account.
  flows_playbook_template: 'The ready-made playbooks, the same for every workspace',
};

/** The Reach extensions: the ones the product grants in `buffcore.config.ts`. */
const granted = Object.keys(composition.product.extensions ?? {});
const reach = extensions.filter((module) => granted.includes(module.key));

const A: Actor = member;
const A_ACCOUNT = member.accountIds?.[0] ?? '';
const B_ACCOUNT = uuidv7();
const B_USER = uuidv7();
const B_PERSON = uuidv7();
const B: Actor = { kind: 'member', id: B_USER, accountIds: [B_ACCOUNT] };
/** Words only B's data holds: if one is in an answer to A, B's data got out. */
const B_EMAIL = 'bea@bea-sheds.example';
const B_ADDRESS = 'hello@bea-sheds.example';
const B_CUSTOMER = 'customer@bea-clients.example';
const B_DOMAIN = 'bea-sheds.example';
const B_WORD = 'quokkashed';
const B_WORDS = [B_EMAIL, B_ADDRESS, B_CUSTOMER, B_DOMAIN, B_WORD];

/**
 * Columns that name a person. People live in the contacts module, which this product does not have
 * yet, so a row cannot tell whose a person's id is and may hold any.
 */
const PERSON_COLUMNS = new Set(['person_id', 'subject_id']);

const ANSWERS_OK = [200, 201, 202, 204];
const REFUSED = [400, 403, 404, 409, 422];

describe('two workspaces never see each other (C-100)', () => {
  let t: TestApp;
  /** Every id B's rows hold, and the other values that are B's alone. */
  let bIds: string[] = [];
  let bRowIds: string[] = [];
  let tables: { name: string; scoped: boolean }[] = [];
  let sent = 0;

  /** The API allows a person 300 calls a minute; this test makes thousands, so it clears the count. */
  const clearLimits = async () => {
    const keys = await t.app.redis.keys(`${t.app.keyPrefix}rl:*`);
    if (keys.length) await t.app.redis.del(...keys);
  };

  const call = async (who: Actor, method: string, url: string, payload?: unknown) => {
    if (++sent % 200 === 0) await clearLimits();
    return t.server.inject({
      method: method as 'GET',
      url,
      headers: actAs(who),
      ...(payload === undefined ? {} : { payload: payload as object }),
    });
  };

  /** What of B's is in an answer to A, other than what A sent in its own request. */
  const leakIn = (answer: string, request: string) =>
    [...bIds, ...B_WORDS].find((mark) => answer.includes(mark) && !request.includes(mark));

  /**
   * Where A's own rows hold the id of a row of B's (or B's workspace or member): a conversation on
   * B's line, a note on B's conversation. Nothing A is asked may leave one there.
   */
  const heldByA = async () => {
    const found: string[] = [];
    for (const table of tables.filter(({ scoped }) => scoped)) {
      const rows = JSON.stringify(
        (await rowsOf(`select * from "${table.name}" where account_id = ?`, [A_ACCOUNT])).map(
          (row) =>
            Object.fromEntries(Object.entries(row).filter(([key]) => !PERSON_COLUMNS.has(key))),
        ),
      );
      const id = bRowIds.find((candidate) => rows.includes(candidate));
      if (id) found.push(`${table.name} holds B's ${id}`);
    }
    return found;
  };

  /**
   * Whether a word the test handed A to write (WRITE_WORDS) is now in A's own rows: A saved it as its
   * own (its postal address), so an answer that shows it back to A shows A's, not B's.
   */
  const writtenByA = async (mark: string) => {
    if (!Object.values(WRITE_WORDS).includes(mark)) return false;
    for (const table of tables.filter(({ scoped }) => scoped)) {
      const rows = await rowsOf(`select * from "${table.name}" where account_id = ?`, [A_ACCOUNT]);
      if (JSON.stringify(rows).includes(mark)) return true;
    }
    return false;
  };

  const rowsOf = (sql: string, params: unknown[] = []) =>
    t.app.orm.em.fork().getConnection().execute<Record<string, unknown>[]>(sql, params);

  /** Every row of B's, table by table. */
  const snapshotOfB = async () => {
    const snapshot: Record<string, unknown[]> = {};
    for (const table of tables.filter(({ scoped }) => scoped)) {
      snapshot[table.name] = await rowsOf(
        `select * from "${table.name}" where account_id = ? order by id`,
        [B_ACCOUNT],
      );
    }
    return snapshot;
  };

  /** What a workspace holds: a line, a message, a conversation, a fact and a balance entry, and more. */
  const fill = async (who: Actor, tag: string) => {
    const ok = async (method: string, url: string, body?: unknown) => {
      const res = await call(who, method, url, body);
      expect(res.statusCode, `${method} ${url}: ${res.body}`).toBeLessThan(300);
      return res.json();
    };
    const address = tag === 'b' ? B_ADDRESS : `hello@${tag}-shop.example`;
    const customer = tag === 'b' ? B_CUSTOMER : `customer@${tag}-clients.example`;
    const word = tag === 'b' ? B_WORD : `${tag}dingo`;
    const { line } = await ok('POST', '/v1/ext/channels/lines', {
      kind: 'email',
      address,
      purpose: 'support',
    });
    // The mail comes in as a provider's would, through the inbound simulator: the door is shut to members.
    const arrived = await simulateInbound(t.app, who.accountIds?.[0] as string, {
      to: address,
      from: customer,
      subject: `${word} question`,
      body: `Do you sell ${word}?`,
    });
    expect(arrived).toBe('stored');
    const { thread } = await ok('POST', '/v1/ext/conversations/open', {
      lineId: line.id,
      peer: customer,
      personId: tag === 'b' ? B_PERSON : uuidv7(),
      body: `Do you sell ${word}?`,
    });
    await ok('POST', `/v1/ext/conversations/threads/${thread.id}/notes`, {
      text: `${word} private note`,
    });
    await ok('POST', '/v1/ext/knowledge/items', {
      type: 'document',
      kind: 'fact',
      title: `${word} fact`,
      text: `We sell ${word} every day.`,
      source: 'test',
    });
    await ok('POST', '/v1/ext/knowledge/items', {
      type: 'memory',
      subjectId: tag === 'b' ? B_PERSON : uuidv7(),
      text: `Likes ${word}.`,
      source: 'test',
    });
    await ok('GET', '/v1/ext/reach/balance');
    await ok('POST', '/v1/ext/reach/balance/reserve', { cents: 5, what: 'update' });
    await ok('POST', '/v1/ext/channels/domains', {
      name: tag === 'b' ? B_DOMAIN : `${tag}-shop.example`,
    });
    await ok('POST', '/v1/ext/reach/site/answers', {
      name: `${word} sheds`,
      what: 'We build sheds',
      who: 'Gardeners',
    });
    await call(who, 'POST', '/v1/ext/topup/checkouts', {
      amountCents: 1000,
      reference: 'reach.topup',
      returnPath: '/balance',
    });
  };

  beforeAll(async () => {
    t = await createProductTestApp(composition);
    const em = t.app.orm.em.fork();
    const now = new Date();
    em.create(User, {
      id: B_USER,
      name: 'Bea Builder',
      email: B_EMAIL,
      emailVerified: true,
      locale: 'en',
      createdAt: now,
      updatedAt: now,
    });
    em.create(Account, {
      id: B_ACCOUNT,
      displayId: `${identity.displayPrefix}-BEA001`,
      kind: identity.accountKind,
      defaultLocale: 'en',
    });
    em.create(AccountMember, {
      accountId: B_ACCOUNT,
      userId: B_USER,
      role: 'owner',
      isPrimary: true,
    });
    await em.flush();

    await fill(A, 'a');
    await fill(B, 'b');

    const prefix = `^(${granted.join('|')})_`;
    const found = await rowsOf(
      `select table_name as name, bool_or(column_name = 'account_id') as scoped
         from information_schema.columns
        where table_schema = current_schema() and table_name ~ ?
        group by table_name order by table_name`,
      [prefix],
    );
    tables = found.map((row) => ({ name: String(row.name), scoped: row.scoped === true }));

    const ids = new Set<string>([B_ACCOUNT, B_USER, B_PERSON]);
    for (const table of tables.filter(({ scoped }) => scoped)) {
      for (const row of await rowsOf(`select id from "${table.name}" where account_id = ?`, [
        B_ACCOUNT,
      ])) {
        ids.add(String(row.id));
      }
    }
    // B's person is a contact that lives in no Reach table, so a row of A's may name it.
    bRowIds = [...ids].filter((id) => id !== B_PERSON);
    bIds = [...ids];
  }, 60_000);
  afterAll(async () => t?.close());

  it('has a workspace B with rows in every Reach table that a workspace fills', async () => {
    expect(A_ACCOUNT).not.toBe('');
    const held = new Set(
      Object.entries(await snapshotOfB()).flatMap(([table, rows]) => (rows.length ? [table] : [])),
    );
    // Lines, messages, conversations, facts and balance entries, as asked; a later table needs no row here.
    for (const table of [
      'channels_line',
      'channels_message',
      'conversations_thread',
      'knowledge_document',
      'reach_balance_entry',
    ]) {
      expect(held.has(table), `${table} has a row of B's`).toBe(true);
    }
  });

  it("lets B see what is B's, so an empty answer to A means something", async () => {
    const search = await call(B, 'GET', `/v1/ext/conversations/search?q=${B_WORD}`);
    expect(search.json().items.length).toBeGreaterThan(0);
    const recall = await call(B, 'GET', `/v1/ext/knowledge/recall?question=${B_WORD}`);
    expect(recall.json().items.length).toBeGreaterThan(0);
    const lines = await call(B, 'GET', '/v1/ext/channels/lines');
    expect(lines.json().items.map((line: { address: string }) => line.address)).toEqual([
      B_ADDRESS,
    ]);
  });

  it('gives every Reach table an accountId, except the ones declared global', async () => {
    expect(tables.length).toBeGreaterThanOrEqual(15);
    const unscoped = tables.filter(({ name, scoped }) => !scoped && !(name in GLOBAL_TABLES));
    expect(
      unscoped.map(({ name }) => name),
      'tables with no account_id',
    ).toEqual([]);
    // The declared global tables exist, so a stale declaration is noticed.
    for (const name of Object.keys(GLOBAL_TABLES)) {
      expect(
        tables.some((table) => table.name === name),
        `${name} is declared global but is not a table`,
      ).toBe(true);
    }
    // The entities say the same: each one of a Reach table has an accountId property.
    type Meta = { tableName?: string; collection?: string; properties: object };
    const known = t.app.orm.getMetadata().getAll() as unknown;
    const all: Meta[] = known instanceof Map ? [...known.values()] : Object.values(known as object);
    const tableOf = (meta: Meta) => meta.tableName ?? meta.collection ?? '';
    const entities = all.filter((meta) =>
      granted.some((key) => tableOf(meta).startsWith(`${key}_`)),
    );
    // (A table with no entity, such as the scaffold's `reach_items`, is still held to the column check above.)
    expect(entities.length).toBeGreaterThanOrEqual(15);
    for (const meta of entities) {
      if (tableOf(meta) in GLOBAL_TABLES) continue;
      expect(Object.keys(meta.properties), `${tableOf(meta)} entity`).toContain('accountId');
    }
  });

  it('offers only actions that are routes, so the calls below reach every one', () => {
    for (const module of reach) {
      const names = new Set(
        (module.routes ?? []).map(({ route }) => `${module.key}.${route.name}`),
      );
      for (const offer of module.extension?.offers ?? []) {
        expect(names.has(offer), `${offer} is not the key of a route`).toBe(true);
      }
    }
  });

  // A module that takes no calls has nothing to refuse: inboundmail (C-098) answers BuffCore's inbound
  // hook and hands each mail to channels, whose routes are held below. It keeps no table.
  const NO_ROUTES = ['inboundmail'];

  it('has routes in every module but those named as taking no calls', () => {
    for (const module of reach) {
      const takesCalls = (module.routes ?? []).length > 0;
      expect(takesCalls, `${module.key} has no routes`).toBe(!NO_ROUTES.includes(module.key));
    }
  });

  const called = reach.filter((module) => !NO_ROUTES.includes(module.key));
  describe.each(called.map((module) => [module.key, module] as const))('%s', (_key, module) => {
    it("refuses A every route with B's ids, or answers nothing of B's, and leaves B's rows alone", async () => {
      const routes = module.routes ?? [];
      expect(routes.length).toBeGreaterThan(0);
      // One line for each kind of problem on a route, with the first call that showed it.
      const found = new Map<string, { count: number; first: string }>();
      const problem = (kind: string, first: string) => {
        const seen = found.get(kind);
        if (seen) seen.count += 1;
        else found.set(kind, { count: 1, first });
      };
      for (const { route } of routes) {
        const before = await snapshotOfB();
        const held = new Set(await heldByA());
        const calls = callsFor(route, bIds);
        expect(calls.length, `${route.name} has calls`).toBeGreaterThan(0);
        for (const request of calls) {
          const res = await call(A, route.method, request.url, request.body);
          const where = `${route.method} ${request.url} ${JSON.stringify(request.body ?? '')}`;
          if (ANSWERS_OK.includes(res.statusCode)) {
            const leaked = leakIn(res.body, where);
            if (leaked && !(await writtenByA(leaked))) {
              problem(
                `${route.name} answered ${res.statusCode} with something of B's`,
                `${where} -> ${res.body.slice(0, 300)}`,
              );
            }
          } else if (!REFUSED.includes(res.statusCode)) {
            problem(
              `${route.name} answered ${res.statusCode}`,
              `${where} -> ${res.body.slice(0, 200)}`,
            );
          }
        }
        for (const now of await heldByA()) {
          if (!held.has(now)) problem(`${route.name} left A's rows holding: ${now}`, '');
        }
        expect(await snapshotOfB(), `${route.name} left B's rows alone`).toEqual(before);
      }
      expect(
        [...found].map(([kind, { count, first }]) => `${kind} (${count} calls), e.g. ${first}`),
      ).toEqual([]);
    }, 180_000);
  });

  it("never opens a conversation in A for a mail to B's address", async () => {
    await clearLimits();
    const inA = () =>
      rowsOf(
        'select id, line_id, peer from conversations_thread where account_id = ? order by id',
        [A_ACCOUNT],
      );
    const messagesInA = () =>
      rowsOf('select id from channels_message where account_id = ? order by id', [A_ACCOUNT]);
    // B's own mail was queued for the AI to sort (C-022): let that finish first, so what is compared
    // below is only what A's attempts could have changed.
    await drainJobs(t.app);
    const [threads, messages, bBefore] = [await inA(), await messagesInA(), await snapshotOfB()];
    const mail = (to: string) => ({
      type: 'message',
      to,
      from: 'stranger@elsewhere.example',
      subject: `${B_WORD} hello`,
      body: `Hello ${B_WORD}`,
    });
    for (const to of [B_ADDRESS, B_ADDRESS.toUpperCase(), ` ${B_ADDRESS} `]) {
      expect(await simulateInbound(t.app, A_ACCOUNT, mail(to)), to).toBe('ignored');
    }
    // A signed-in member of A, or of B, cannot post as the provider at all.
    for (const who of [A, B]) {
      const refused = await call(who, 'POST', '/v1/ext/channels/receive/email', mail(B_ADDRESS));
      expect(refused.statusCode).toBe(403);
    }
    await drainJobs(t.app);
    expect(await inA()).toEqual(threads);
    expect(await messagesInA()).toEqual(messages);
    expect(await snapshotOfB()).toEqual(bBefore);
    // The same mail as B's own is stored on B's line.
    expect(await simulateInbound(t.app, B_ACCOUNT, mail(B_ADDRESS))).toBe('stored');
    // And A cannot take B's address as its own line.
    const taken = await call(A, 'POST', '/v1/ext/channels/lines', {
      kind: 'email',
      address: B_ADDRESS,
      purpose: 'support',
    });
    expect(taken.statusCode).toBe(409);
  });
});

/* ---------------------------------------------------------------------------------------------
 * Calls made from a route's own contract: its path, its params, its query and its body.
 * ------------------------------------------------------------------------------------------- */

interface Schema {
  type?: string | string[];
  format?: string;
  enum?: unknown[];
  const?: unknown;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  oneOf?: Schema[];
  anyOf?: Schema[];
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  pattern?: string;
}

const schemaOf = (schema: unknown): Schema | null =>
  schema
    ? (z.toJSONSchema(schema as z.ZodType, {
        io: 'input',
        unrepresentable: 'any',
        reused: 'inline',
      }) as Schema)
    : null;

/** B's own value for a field that names one of B's things; any other id field takes the id tried. */
const NATURAL: Record<string, string> = {
  memberId: B_USER,
  ownerId: B_USER,
  personId: B_PERSON,
  subjectId: B_PERSON,
};
const natural = (name: string, tried: string): string => NATURAL[name] ?? tried;

/**
 * B's words for the fields that look something up (a search), and for the one that names an address
 * (a clash with B's, which must be refused). Nothing else is filled with them: a word A writes into
 * its own rows would come back in A's own answers and look like a leak.
 */
const SEARCH_WORDS: Record<string, string> = {
  q: B_WORD,
  question: B_WORD,
  address: B_ADDRESS,
};
const WRITE_WORDS: Record<string, string> = { address: B_ADDRESS };

/** How a request's fields are filled: its ids, and the words it uses. */
interface Fill {
  id: (name: string) => string;
  words: Record<string, string>;
}

const CANDIDATES = ['x', '/x', '<x@x.x>', 'x@x.x'];

function value(schema: Schema, name: string, variant: number, fill: Fill): unknown {
  const branches = schema.oneOf ?? schema.anyOf;
  if (branches?.length)
    return value(branches[variant % branches.length] as Schema, name, variant, fill);
  if (schema.const !== undefined) return schema.const;
  if (schema.enum?.length) return schema.enum[variant % schema.enum.length];
  const type = Array.isArray(schema.type)
    ? schema.type.find((kind) => kind !== 'null')
    : schema.type;
  if (type === 'string') {
    if (schema.format === 'uuid' || name === 'cursor') return fill.id(name);
    if (schema.format === 'date-time') return '2030-01-01T00:00:00.000Z';
    if (schema.format === 'date') return '2030-01-01';
    if (fill.words[name]) return fill.words[name];
    const fitting = schema.pattern
      ? CANDIDATES.find((candidate) => new RegExp(schema.pattern as string).test(candidate))
      : undefined;
    return fitting ?? 'x'.repeat(Math.min(schema.minLength ?? 1, schema.maxLength ?? 1000));
  }
  if (type === 'integer' || type === 'number') {
    return Math.min(Math.max(schema.minimum ?? 1, 1), schema.maximum ?? Number.MAX_SAFE_INTEGER);
  }
  if (type === 'boolean') return variant % 2 === 1;
  if (type === 'array') return schema.items ? [value(schema.items, name, variant, fill)] : [];
  if (type === 'object') return pick(schema, Object.keys(schema.properties ?? {}), variant, fill);
  return undefined;
}

/** An object with only the properties named. A property of a kind we can't fill is left out. */
function pick(schema: Schema, names: string[], variant: number, fill: Fill) {
  const out: Record<string, unknown> = {};
  for (const name of names) {
    const filled = value(schema.properties?.[name] as Schema, name, variant, fill);
    if (filled !== undefined) out[name] = filled;
  }
  return out;
}

/** The shapes one object takes: everything (once for each of three variants), the required fields alone, and each optional one alone. */
function shapes(schema: Schema | null, fill: Fill): unknown[] {
  if (!schema) return [undefined];
  const branches = schema.oneOf ?? schema.anyOf;
  if (branches) return branches.flatMap((branch) => shapes(branch, fill));
  const names = Object.keys(schema.properties ?? {});
  const required = names.filter((name) => schema.required?.includes(name));
  const optional = names.filter((name) => !required.includes(name));
  return [
    ...[0, 1, 2].map((variant) => pick(schema, names, variant, fill)),
    pick(schema, required, 0, fill),
    ...optional.map((name) => pick(schema, [...required, name], 0, fill)),
  ];
}

interface Request {
  url: string;
  body?: unknown;
}

/**
 * Every call to make for a route: each of B's ids tried in its id fields, once as the same id in
 * all of them and once with B's own value in the fields that name B's things, and each shape of
 * its params, query and body.
 */
function callsFor(route: BoundRoute['route'], bIds: readonly string[]): Request[] {
  const parts = route as unknown as {
    path: string;
    params?: unknown;
    query?: unknown;
    body?: unknown;
  };
  const [params, query, body] = [
    schemaOf(parts.params),
    schemaOf(parts.query),
    schemaOf(parts.body),
  ];
  const seen = new Map<string, Request>();
  const asId = bIds.flatMap((tried) => [
    (_name: string) => tried,
    (name: string) => (name === 'id' ? tried : natural(name, tried)),
  ]);
  for (const id of asId) {
    for (const p of shapes(params, { id, words: {} })) {
      for (const q of shapes(query, { id, words: SEARCH_WORDS })) {
        for (const b of shapes(body, { id, words: WRITE_WORDS })) {
          const path = parts.path.replace(/:(\w+)/g, (_, key: string) =>
            encodeURIComponent(String((p as Record<string, unknown> | undefined)?.[key] ?? 'x')),
          );
          const search = new URLSearchParams(
            Object.entries((q as Record<string, unknown> | undefined) ?? {}).map(
              ([key, v]): [string, string] => [
                key,
                typeof v === 'object' ? JSON.stringify(v) : String(v),
              ],
            ),
          ).toString();
          const url = search ? `${path}?${search}` : path;
          const request: Request =
            route.method === 'GET' || b === undefined ? { url } : { url, body: b };
          seen.set(`${url} ${JSON.stringify(request.body ?? '')}`, request);
        }
      }
    }
  }
  return [...seen.values()];
}
