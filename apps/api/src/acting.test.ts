// @vitest-environment node
import { ACCOUNT_HEADER } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { Account, AccountMember, User } from '@buffcore/modules/identity';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import type { Actor } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import composition, { identity } from './app.ts';
import { guarded, OWNER_ONLY, READS_BY_POST, WATCHER, WRITERS_READ } from './roles.ts';
import { candidatesFor } from './route-requests.ts';

/**
 * C-126: Sam works in Maya's workspace. He is a Teammate on her team and the Owner of the workspace
 * his own sign-up made, which is his first. Every call names the workspace it is for (BuffCore's
 * `X-Account-Id`), and what the role holds there decides it: the Owner-only routes are refused him in
 * hers, and the two workspaces never mix. The routes are read from the extensions, so one added
 * later is covered with no edit here.
 */

const MAYA_ACCOUNT = member.accountIds?.[0] as string;
const SAM_ACCOUNT = uuidv7();
const WANDA_ACCOUNT = uuidv7();
const [SAM_ID, WANDA_ID, STRANGER_ID] = [uuidv7(), uuidv7(), uuidv7()];
/** His own workspace is his first, so it is the one a call with no choice acts for. */
const sam: Actor = { kind: 'member', id: SAM_ID, accountIds: [SAM_ACCOUNT, MAYA_ACCOUNT] };
const wanda: Actor = { kind: 'member', id: WANDA_ID, accountIds: [WANDA_ACCOUNT, MAYA_ACCOUNT] };
const stranger: Actor = { kind: 'member', id: STRANGER_ID, accountIds: [uuidv7()] };

// A read only the Owner makes (finding a person to forget) is a door, not a read every role may make.
const keysOf = (route: { method: string }, key: string) =>
  !OWNER_ONLY.includes(key) &&
  ((route.method === 'GET' && !WRITERS_READ.includes(key)) || READS_BY_POST.includes(key));
const doors = guarded.filter(
  ({ key, route }) => route.access !== 'public' && !route.intake && !keysOf(route, key),
);
const reads = guarded.filter(
  ({ key, route }) => route.access !== 'public' && !route.intake && keysOf(route, key),
);

describe("Sam works in Maya's workspace (C-126)", () => {
  let t: TestApp;
  let sent = 0;

  /** The API allows a person 300 calls a minute; this test makes more, so it clears the count. */
  const call = async (
    who: Actor,
    inAccount: string | undefined,
    method: string,
    url: string,
    payload?: unknown,
  ) => {
    if (++sent % 100 === 0) {
      const keys = await t.app.redis.keys(`${t.app.keyPrefix}rl:*`);
      if (keys.length) await t.app.redis.del(...keys);
    }
    return t.server.inject({
      method: method as 'GET',
      url,
      headers: { ...actAs(who), ...(inAccount ? { [ACCOUNT_HEADER]: inAccount } : {}) },
      ...(payload === undefined ? {} : { payload: payload as object }),
    });
  };

  beforeAll(async () => {
    t = await createProductTestApp(composition);
    const em = t.app.orm.em.fork();
    const now = new Date();
    for (const [id, name, own, role] of [
      [SAM_ID, 'Sam Okafor', SAM_ACCOUNT, 'teammate'],
      [WANDA_ID, 'Wanda Watcher', WANDA_ACCOUNT, 'watcher'],
    ] as const) {
      em.create(User, {
        id,
        name,
        email: `${name.split(' ')[0]?.toLowerCase()}@example.test`,
        emailVerified: true,
        locale: 'en',
        createdAt: now,
        updatedAt: now,
      });
      em.create(Account, {
        id: own,
        displayId: `${identity.displayPrefix}-${role.slice(0, 3).toUpperCase()}001`,
        kind: identity.accountKind,
        defaultLocale: 'en',
      });
      em.create(AccountMember, { accountId: own, userId: id, role: 'owner', isPrimary: true });
      em.create(AccountMember, { accountId: MAYA_ACCOUNT, userId: id, role, isPrimary: false });
    }
    await em.flush();
  }, 60_000);
  afterAll(async () => t?.close());

  /** What a request needs to get past validation, found by asking as Maya, who may do everything. */
  const requests = new Map<string, { url: string; body?: unknown }>();
  const requestFor = async ({ key, route }: (typeof guarded)[number]) => {
    const known = requests.get(key);
    if (known) return known;
    for (const candidate of candidatesFor(route)) {
      const res = await call(member, undefined, route.method, candidate.url, candidate.body);
      if (res.statusCode !== 400 || res.json().code !== 'validation_failed') {
        requests.set(key, candidate);
        return candidate;
      }
    }
    throw new Error(`${key}: no request this test makes gets past validation`);
  };

  /** Whether an answer is the refusal of this action: BuffCore's `right`, or the package's own sentence. */
  const refusedFor = (
    res: { statusCode: number; json: () => Record<string, unknown> },
    key: string,
  ) => {
    if (res.statusCode !== 403) return false;
    const body = res.json() as { messageKey?: string; details?: { right?: string } };
    const pack = key.split('.')[0];
    return (
      body.details?.right === key ||
      body.messageKey === `${pack}.errors.watcher` ||
      body.messageKey === `${pack}.errors.owner`
    );
  };

  it('refuses a Teammate each Owner-only route in her workspace, and lets him use them in his own', async () => {
    expect(OWNER_ONLY.length).toBeGreaterThan(0);
    for (const key of OWNER_ONLY) {
      const door = guarded.find((one) => one.key === key);
      if (!door) throw new Error(`${key} is no route`);
      const request = await requestFor(door);
      const inMaya = await call(sam, MAYA_ACCOUNT, door.route.method, request.url, request.body);
      expect(refusedFor(inMaya, key), `${key} in hers: ${inMaya.statusCode} ${inMaya.body}`).toBe(
        true,
      );
      // The same call in his own workspace, where he is the Owner, is not refused by the action.
      const inOwn = await call(sam, SAM_ACCOUNT, door.route.method, request.url, request.body);
      expect(refusedFor(inOwn, key), `${key} in his: ${inOwn.statusCode} ${inOwn.body}`).toBe(
        false,
      );
      // With no choice made, his first workspace is his own.
      const first = await call(sam, undefined, door.route.method, request.url, request.body);
      expect(refusedFor(first, key), `${key} with no choice: ${first.body}`).toBe(false);
    }
  });

  describe.each([
    ['a Teammate', sam, 'teammate'],
    ['a Watcher', wanda, 'watcher'],
  ] as const)('%s acting in her workspace', (_name, who, role) => {
    it.each(doors.map((door) => [door.key, door] as const))('%s', async (key, door) => {
      const request = await requestFor(door);
      const res = await call(who, MAYA_ACCOUNT, door.route.method, request.url, request.body);
      const allowed = role === 'teammate' ? !OWNER_ONLY.includes(key) : WATCHER.includes(key);
      expect(refusedFor(res, key), `${key}: ${res.statusCode} ${res.body}`).toBe(!allowed);
      if (allowed) expect(res.json().code, `${key}: ${res.body}`).not.toBe('validation_failed');
    });

    it('reads everything', async () => {
      for (const door of reads) {
        const request = await requestFor(door);
        const res = await call(who, MAYA_ACCOUNT, door.route.method, request.url, request.body);
        expect(res.statusCode, `${door.key}: ${res.body}`).not.toBe(403);
      }
    });
  });

  it('keeps his own workspace apart from hers', async () => {
    const reserve = (account: string | undefined) =>
      call(sam, account, 'POST', '/v1/ext/reach/balance/reserve', { cents: 5, what: 'update' });
    const balance = async (account: string | undefined) =>
      (await call(sam, account, 'GET', '/v1/ext/reach/balance')).json().balanceCents as number;
    const [hers, his] = [await balance(MAYA_ACCOUNT), await balance(SAM_ACCOUNT)];
    // Held in hers, it is hers that falls; his own is as it was, and the other way round.
    expect((await reserve(MAYA_ACCOUNT)).statusCode).toBeLessThan(300);
    expect(await balance(MAYA_ACCOUNT)).toBeLessThan(hers);
    expect(await balance(SAM_ACCOUNT)).toBe(his);
    const afterHers = await balance(MAYA_ACCOUNT);
    expect((await reserve(SAM_ACCOUNT)).statusCode).toBeLessThan(300);
    expect(await balance(SAM_ACCOUNT)).toBeLessThan(his);
    expect(await balance(MAYA_ACCOUNT)).toBe(afterHers);

    // A line made in each shows in that workspace only. With no choice, he is in his own.
    const line = (address: string, account: string | undefined) =>
      call(sam, account, 'POST', '/v1/ext/channels/lines', {
        kind: 'email',
        address,
        purpose: 'support',
      });
    const addresses = async (account: string | undefined) =>
      (
        (await call(sam, account, 'GET', '/v1/ext/channels/lines')).json().items as {
          address: string;
        }[]
      ).map((one) => one.address);
    expect((await line('hello@okafor-studio.example', SAM_ACCOUNT)).statusCode).toBeLessThan(300);
    expect((await line('hello@lumen-notes.example', MAYA_ACCOUNT)).statusCode).toBeLessThan(300);
    expect(await addresses(SAM_ACCOUNT)).toEqual(['hello@okafor-studio.example']);
    expect(await addresses(undefined)).toEqual(['hello@okafor-studio.example']);
    // Hers holds whatever her workspace had, and the one made there, and none of his.
    const inHers = await addresses(MAYA_ACCOUNT);
    expect(inHers).toContain('hello@lumen-notes.example');
    expect(inHers).not.toContain('hello@okafor-studio.example');
  });

  it('refuses a workspace he is not in, by its id, whoever asks', async () => {
    const other = uuidv7();
    for (const account of [other, WANDA_ACCOUNT]) {
      const res = await call(sam, account, 'GET', '/v1/ext/reach/balance');
      expect(res.statusCode, `${account}: ${res.body}`).toBe(403);
    }
    // A stranger to Maya's team cannot name it, and reads nothing of hers.
    const res = await call(stranger, MAYA_ACCOUNT, 'GET', '/v1/ext/reach/balance');
    expect(res.statusCode).toBe(403);
    expect(res.body).not.toContain(MAYA_ACCOUNT);
  });

  it('tells him each of his workspaces, his role in it and what that role holds (GET /v1/me)', async () => {
    // About the person, so it names every workspace whichever one is open.
    for (const account of [undefined, MAYA_ACCOUNT, SAM_ACCOUNT]) {
      const res = await call(sam, account, 'GET', '/v1/me');
      expect(res.statusCode, res.body).toBe(200);
      const accounts = res.json().accounts as {
        id: string;
        role: string;
        isPrimary: boolean;
        can?: string[];
      }[];
      const [his, hers] = [SAM_ACCOUNT, MAYA_ACCOUNT].map((id) =>
        accounts.find((one) => one.id === id),
      );
      expect([his?.role, his?.isPrimary, hers?.role, hers?.isPrimary]).toEqual([
        'owner',
        true,
        'teammate',
        false,
      ]);
      // Owner of his own, the team is his to invite. In hers a Teammate does not, and does the rest.
      // (`can` names no Owner-only Reach action, since no role's list holds one: the app hides money
      // by role, until BuffCore lists them.)
      expect(his?.can).toContain('identity.invite_member');
      expect(hers?.can).not.toContain('identity.invite_member');
      expect(hers?.can).toContain('reach.save_answers');
    }
  });
});
