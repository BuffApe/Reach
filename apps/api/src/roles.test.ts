// @vitest-environment node
import { uuidv7 } from '@buffcore/db';
import { AccountMember, User } from '@buffcore/modules/identity';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import type { Actor, BoundRoute } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import composition from './app.ts';
import { guarded, OWNER_ONLY, READS_BY_POST, TEAMMATE, WATCHER, WRITERS_READ } from './roles.ts';
import { candidatesFor } from './route-requests.ts';

/**
 * C-125: each role does only what it says. An Owner may do everything; a Teammate everything but
 * add money; a Watcher only reads (and adds a private note, until C-114 builds notes). The doors are
 * read from the routes themselves, so a write route added later with no action fails here until it
 * names one in its package's `rights.ts` and asks for it.
 */

const all = guarded;

const isPublic = (route: BoundRoute['route']) => route.access === 'public' || route.intake === true;
// A read only the Owner makes (finding a person to forget) is a door, not a read every role may make.
const isRead = (key: string, route: BoundRoute['route']) =>
  !OWNER_ONLY.includes(key) &&
  ((route.method === 'GET' && !WRITERS_READ.includes(key)) || READS_BY_POST.includes(key));

/** Every door a role is held to: a write, a send, a spend, or an import. */
const doors = all.filter(({ key, route }) => !isPublic(route) && !isRead(key, route));
const reads = all.filter(({ key, route }) => !isPublic(route) && isRead(key, route));

const ACCOUNT = member.accountIds?.[0] as string;
const TEAMMATE_ID = uuidv7();
const WATCHER_ID = uuidv7();
const owner: Actor = member;
const teammate: Actor = { kind: 'member', id: TEAMMATE_ID, accountIds: [ACCOUNT] };
const watcher: Actor = { kind: 'member', id: WATCHER_ID, accountIds: [ACCOUNT] };

describe('each role does only what it says (C-125)', () => {
  let t: TestApp;
  let sent = 0;

  /** The API allows a person 300 calls a minute; this test makes more, so it clears the count. */
  const call = async (who: Actor, method: string, url: string, payload?: unknown) => {
    if (++sent % 100 === 0) {
      const keys = await t.app.redis.keys(`${t.app.keyPrefix}rl:*`);
      if (keys.length) await t.app.redis.del(...keys);
    }
    return t.server.inject({
      method: method as 'GET',
      url,
      headers: actAs(who),
      ...(payload === undefined ? {} : { payload: payload as object }),
    });
  };

  beforeAll(async () => {
    t = await createProductTestApp(composition);
    const em = t.app.orm.em.fork();
    const now = new Date();
    for (const [id, role] of [
      [TEAMMATE_ID, 'teammate'],
      [WATCHER_ID, 'watcher'],
    ] as const) {
      em.create(User, {
        id,
        name: role,
        email: `${role}@example.test`,
        emailVerified: true,
        locale: 'en',
        createdAt: now,
        updatedAt: now,
      });
      em.create(AccountMember, { accountId: ACCOUNT, userId: id, role, isPrimary: true });
    }
    await em.flush();
  }, 60_000);
  afterAll(async () => t?.close());

  /** What a request needs to get past validation, found by asking as the Owner. */
  const requests = new Map<string, { url: string; body?: unknown }>();
  const requestFor = async ({ key, route }: (typeof all)[number]) => {
    const known = requests.get(key);
    if (known) return known;
    for (const candidate of candidatesFor(route)) {
      const res = await call(owner, route.method, candidate.url, candidate.body);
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
    const own = `${key.split('.')[0]}.errors.watcher`;
    return (
      body.details?.right === key ||
      body.messageKey === own ||
      body.messageKey === `${key.split('.')[0]}.errors.owner`
    );
  };

  it('gives each role only actions that are routes, and every write route an action', () => {
    const keys = new Set(all.map(({ key }) => key));
    const given = [...TEAMMATE, ...OWNER_ONLY, ...WATCHER];
    expect(
      given.filter((key) => !keys.has(key)),
      'actions that are no route',
    ).toEqual([]);
    expect(
      doors.map(({ key }) => key).filter((key) => !given.includes(key)),
      'write routes with no action: name it in the package rights.ts and ask for it in the handler',
    ).toEqual([]);
    for (const key of WATCHER) expect(TEAMMATE, `${key} is held by a Teammate too`).toContain(key);
    for (const key of OWNER_ONLY) expect(TEAMMATE).not.toContain(key);
    expect([...OWNER_ONLY].sort()).toEqual([
      'channels.free_split',
      'channels.give_address',
      'channels.keep_provider',
      'channels.receive_here',
      'channels.undo_split',
      'contacts.privacy_find',
      'contacts.privacy_forget',
      'contacts.privacy_keep',
      'contacts.privacy_person',
      'flows.invite_waitlist',
      'flows.save_waitlist_reward',
      'flows.send_investor_update',
      'flows.set_weekly_limit',
      'knowledge.set_ai_dial',
      'knowledge.set_ai_switch',
      'reach.check_topup',
      'reach.create_topup',
      'topup.check_checkout',
      'topup.create_checkout',
      'topup.simulate_checkout',
    ]);
  });

  it('gives a Teammate and a Watcher the key of every read, so they can read in a workspace that is not their first (C-126)', () => {
    for (const { key } of reads) {
      expect(TEAMMATE, `${key} is a read a Teammate may make`).toContain(key);
      expect(WATCHER, `${key} is a read a Watcher may make`).toContain(key);
    }
    // An import's progress is the writers': a Teammate reads it, a Watcher does not.
    for (const key of WRITERS_READ) {
      expect(TEAMMATE).toContain(key);
      expect(WATCHER).not.toContain(key);
    }
  });

  describe('an Owner may', () => {
    it.each(doors.map((door) => [door.key, door] as const))('%s', async (key, door) => {
      const request = await requestFor(door);
      const res = await call(owner, door.route.method, request.url, request.body);
      // Not refused by the action; a route may still refuse for its own reason (a signature is its person's).
      expect(refusedFor(res, key), `${key}: ${res.body}`).toBe(false);
    });
  });

  describe('a Teammate may, except money', () => {
    it.each(doors.map((door) => [door.key, door] as const))('%s', async (key, door) => {
      const request = await requestFor(door);
      const res = await call(teammate, door.route.method, request.url, request.body);
      if ((OWNER_ONLY as readonly string[]).includes(key)) {
        expect(refusedFor(res, key), `${key} is the Owner's: ${res.body}`).toBe(true);
      } else {
        expect(refusedFor(res, key), `${key}: ${res.body}`).toBe(false);
        expect(res.json().code, `${key}: ${res.body}`).not.toBe('validation_failed');
      }
    });
  });

  describe('a Watcher is refused every write, send and spend', () => {
    it.each(doors.map((door) => [door.key, door] as const))('%s', async (key, door) => {
      const request = await requestFor(door);
      const res = await call(watcher, door.route.method, request.url, request.body);
      if ((WATCHER as readonly string[]).includes(key)) {
        expect(refusedFor(res, key), `${key}: ${res.body}`).toBe(false);
      } else {
        expect(refusedFor(res, key), `${key}: ${res.statusCode} ${res.body}`).toBe(true);
      }
    });
  });

  describe('every role can still read', () => {
    it.each(reads.map((door) => [door.key, door] as const))('%s', async (key, door) => {
      const request = await requestFor(door);
      for (const [who, name] of [
        [owner, 'an Owner'],
        [teammate, 'a Teammate'],
        [watcher, 'a Watcher'],
      ] as const) {
        const res = await call(who, door.route.method, request.url, request.body);
        expect(res.statusCode, `${key} for ${name}: ${res.body}`).not.toBe(403);
      }
    });
  });
});
