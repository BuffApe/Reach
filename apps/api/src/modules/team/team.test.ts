// @vitest-environment node
import { uuidv7 } from '@buffcore/db';
import { AccountMember, User } from '@buffcore/modules/identity';
import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import type { Actor } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import composition from '../../app.ts';

/**
 * C-124: Sam joins from Maya's invitation. The invitation's link is the app's /join page with the
 * token after a #; the inviter gets it once when she asks; the Owner reads her team's addresses.
 */
describe('joining from the invitation', () => {
  let t: TestApp;
  const ACCOUNT = member.accountIds?.[0] as string;
  const SAM = uuidv7();
  const WATCHER = uuidv7();
  const sam: Actor = { kind: 'member', id: SAM, accountIds: [] };
  const watcher: Actor = { kind: 'member', id: WATCHER, accountIds: [ACCOUNT] };

  beforeAll(async () => {
    t = await createProductTestApp(composition);
    const em = t.app.orm.em.fork();
    const now = new Date();
    for (const [id, name] of [
      [SAM, 'Sam Okafor'],
      [WATCHER, 'Wanda'],
    ] as const) {
      em.create(User, {
        id,
        name,
        email: id === SAM ? 'sam@example.test' : 'wanda@example.test',
        emailVerified: true,
        locale: 'en',
        createdAt: now,
        updatedAt: now,
      });
    }
    em.create(AccountMember, {
      accountId: ACCOUNT,
      userId: WATCHER,
      role: 'watcher',
      isPrimary: true,
    });
    await em.flush();
  }, 60_000);
  afterAll(async () => t?.close());

  const call = (method: 'GET' | 'POST', url: string, as: Actor, payload?: object) =>
    t.server.inject({ method, url, headers: actAs(as), ...(payload ? { payload } : {}) });
  const expiresAt = () => new Date(Date.now() + 14 * 86_400_000).toISOString();
  const invites = `/v1/accounts/${ACCOUNT}/invites`;
  const inviteSam = (link = true) =>
    call('POST', invites, member, {
      email: 'sam@example.test',
      role: 'teammate',
      expiresAt: expiresAt(),
      ...(link ? { link: true } : {}),
    });
  const tokenOf = (link: string) => new URL(link).hash.slice(1);

  it("answers with the app's /join page, the token after a #, to the inviter who asks", async () => {
    const res = await inviteSam();
    expect(res.statusCode, res.body).toBe(200);
    const { link, emailSent } = res.json();
    expect(emailSent).toBe(true);
    const url = new URL(link);
    expect(url.origin).toBe(new URL(t.app.env.APE_APP_URL).origin);
    expect(url.pathname).toBe('/join');
    expect(tokenOf(link)).toMatch(/^[a-f0-9]{64}$/);
  });

  it('puts the same page in the email, and no link in the answer when none was asked for', async () => {
    t.app.outbox.length = 0;
    const res = await inviteSam(false);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().link).toBeUndefined();
    const mail = t.app.outbox.at(-1);
    expect(mail?.to).toBe('sam@example.test');
    expect(`${mail?.text}${mail?.html}`).toMatch(/\/join#[a-f0-9]{64}/);
  });

  it('sends it again with a new token, changes its role, and Sam joins with the last one', async () => {
    const made = (await inviteSam()).json();
    const again = await call('POST', `${invites}/${made.id}/resend`, member, { link: true });
    expect(again.statusCode, again.body).toBe(200);
    const fresh = again.json().link as string;
    expect(tokenOf(fresh)).not.toBe(tokenOf(made.link));

    const changed = await call('POST', `${invites}/${made.id}/change`, member, { role: 'watcher' });
    expect(changed.statusCode, changed.body).toBe(200);
    expect(changed.json().role).toBe('watcher');

    // The first link no longer works; the one sent last does, once, for the invited address.
    const old = await call('POST', '/v1/account-invites/accept', sam, {
      token: tokenOf(made.link),
    });
    expect(old.statusCode).toBeGreaterThanOrEqual(400);
    const joined = await call('POST', '/v1/account-invites/accept', sam, { token: tokenOf(fresh) });
    expect(joined.statusCode, joined.body).toBe(200);
    const twice = await call('POST', '/v1/account-invites/accept', sam, { token: tokenOf(fresh) });
    expect(twice.statusCode).toBeGreaterThanOrEqual(400);
  });

  it("gives the Owner the addresses of her team, each with the member's ID", async () => {
    const res = await call('GET', '/v1/team/emails', member);
    expect(res.statusCode, res.body).toBe(200);
    const { people } = res.json() as { people: { userId: string; email: string }[] };
    expect(people).toContainEqual({ userId: SAM, email: 'sam@example.test' });
    expect(people).toContainEqual({ userId: WATCHER, email: 'wanda@example.test' });
  });

  it('refuses the addresses to a Watcher, and to someone with no workspace', async () => {
    const watching = await call('GET', '/v1/team/emails', watcher);
    expect(watching.statusCode).toBe(403);
    expect(watching.json().details).toEqual({ right: 'team.read_member_emails' });
    const stranger: Actor = { kind: 'member', id: uuidv7(), accountIds: [] };
    expect((await call('GET', '/v1/team/emails', stranger)).statusCode).toBe(403);
  });
});
