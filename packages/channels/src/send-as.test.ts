// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { AuditLog } from '@buffcore/modules/audit';
import { AccountMember } from '@buffcore/modules/identity';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Outgoing, registerAdapter } from './adapter.ts';
import { emailSimulator } from './email.ts';
import { DomainEntity, LineEntity, MessageEntity, SendAsEntity } from './entity.ts';
import { ownName } from './own-name.ts';
import { deleteChannels, exportChannels } from './privacy.ts';
import extension from './server.ts';
import {
  asTeammate,
  asWatcher,
  identity,
  seedTeam,
  TEAMMATE_ID,
  WATCHER_ID,
} from './test/members.ts';

// C-113: everyone's own address, and sending as a teammate with the owner's yes.
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: {
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  },
});

const BASE = '/v1/ext/channels';
const HOUR = 60 * 60 * 1000;

describe('everyone’s own address, and sending as a teammate (C-113)', () => {
  let t: TestApp;
  const seen: Outgoing[] = [];
  let hers: string;
  let shared: string;

  beforeAll(async () => {
    registerAdapter({
      ...emailSimulator,
      send: async (ctx, line, message) => {
        seen.push(message);
        return emailSimulator.send(ctx, line, message);
      },
    });
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { identity }), extension],
      settings: { channels: { footer: null } },
    });
    await seedTeam(t);
    const domain = (await call('POST', `${BASE}/domains`, member, { name: 'lumen.example' })).json()
      .domain.id as string;
    await call('POST', `${BASE}/domains/${domain}/check`, member, {});
    hers = (await address(domain, 'maya', member, true)).json().line.id;
    shared = (await address(domain, 'hello', member, false)).json().line.id;
  });
  afterAll(async () => {
    registerAdapter(emailSimulator);
    await t?.close();
  });

  const call = (method: 'GET' | 'POST' | 'PATCH', url: string, who: object, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(who as never),
      ...(payload ? { payload } : {}),
    });
  const address = (domain: string, name: string, who: object, own: boolean) =>
    call('POST', `${BASE}/domains/${domain}/addresses`, who, { name, purpose: 'founder', own });
  const grant = (who: object, lineId: string, memberId: string, until: Date | null) =>
    call('POST', `${BASE}/lines/${lineId}/send-as`, who, {
      memberId,
      until: until ? until.toISOString() : null,
    });
  const list = (lineId: string, who: object = member) =>
    call('GET', `${BASE}/lines/${lineId}/send-as`, who);
  const takeBack = (who: object, lineId: string, grantId: string) =>
    call('POST', `${BASE}/lines/${lineId}/send-as/${grantId}/take-back`, who, {});
  const send = (who: object, lineId: string, extra: object = {}) =>
    call('POST', `${BASE}/send`, who, {
      lineId,
      to: 'marcus@example.com',
      subject: 'Re: A yearly plan',
      body: 'Yes, of course.',
      ...extra,
    });
  const later = (hours: number) => new Date(Date.now() + hours * HOUR);
  const audited = async (what: string) =>
    (await t.app.orm.em.fork().find(AuditLog, { action: `channels.send_as.${what}` })).length;

  it('marks her own address, and the team’s shared one is no one’s', async () => {
    const lines = (await call('GET', `${BASE}/lines`, member)).json().items;
    const own = lines.find((l: { id: string }) => l.id === hers);
    const team = lines.find((l: { id: string }) => l.id === shared);
    expect(own).toMatchObject({ address: 'maya@lumen.example', personal: true, signAs: 'person' });
    expect(team).toMatchObject({ address: 'hello@lumen.example', personal: false });
    expect((await list(hers)).json()).toEqual({ grants: [], uses: [] });
    // Reading is the team's, not an operator's: someone with no workspace here is refused.
    expect((await list(hers, owner)).statusCode).toBe(403);
  });

  it('refuses a teammate on her address until she says yes, and sends nothing', async () => {
    const before = await t.app.orm.em.fork().count(MessageEntity, { lineId: hers });
    const refused = await send(asTeammate, hers);
    expect(refused.statusCode, refused.body).toBe(403);
    expect(refused.json().messageKey).toBe('channels.errors.sendAsNotAllowed');
    expect(await t.app.orm.em.fork().count(MessageEntity, { lineId: hers })).toBe(before);
    // She herself, and anyone on the shared address, need no yes.
    expect((await send(member, hers)).json().message.sentBy).toBeNull();
    expect((await send(asTeammate, shared)).statusCode).toBe(200);
  });

  it('lets only the owner of an own address give a yes, to a member, for a time to come', async () => {
    const stranger = await grant(asTeammate, hers, TEAMMATE_ID, later(1));
    expect(stranger.statusCode, stranger.body).toBe(403);
    expect((await grant(asWatcher, hers, TEAMMATE_ID, later(1))).json().details).toEqual({
      right: 'channels.grant_send_as',
    });
    const refusals: [object, string, string, Date | null, string][] = [
      [member, hers, member.id, later(1), 'channels.errors.sendAsSelf'],
      [member, hers, uuidv7(), later(1), 'channels.errors.notMember'],
      [member, hers, TEAMMATE_ID, later(-1), 'channels.errors.untilPast'],
      [member, shared, TEAMMATE_ID, later(1), 'channels.errors.notOwn'],
    ];
    for (const [who, line, to, until, key] of refusals) {
      const res = await grant(who, line, to, until);
      expect([res.statusCode, res.json().messageKey], key).toEqual([400, key]);
    }
    expect((await grant(member, uuidv7(), TEAMMATE_ID, later(1))).statusCode).toBe(404);
  });

  it('sends as her under her yes: her address, her name, who sent it kept, and recorded', async () => {
    const until = later(24);
    const given = await grant(member, hers, TEAMMATE_ID, until);
    expect(given.statusCode, given.body).toBe(200);
    expect(given.json().grant).toMatchObject({
      lineId: hers,
      memberId: TEAMMATE_ID,
      grantedBy: member.id,
      endsAt: until.toISOString(),
      endedAt: null,
      endedHow: null,
    });
    const sent = await send(asTeammate, hers, { fromName: 'Sam at Lumen' });
    expect(sent.statusCode, sent.body).toBe(200);
    expect(sent.json().message).toMatchObject({ lineId: hers, sentBy: TEAMMATE_ID });
    // The person who gets it sees her name, never the sender's.
    expect(seen.at(-1)?.fromName).toBe(MINIMAL.member.name);
    const record = (await list(hers, asWatcher)).json();
    expect(record.grants).toHaveLength(1);
    expect(record.uses).toEqual([
      expect.objectContaining({ memberId: TEAMMATE_ID, peer: 'marcus@example.com' }),
    ]);
    expect(await audited('granted')).toBe(1);
    expect(await audited('used')).toBe(1);
    // Her own mail is hers, not "sent by" anyone, and carries her name whatever was asked (C-139).
    expect(
      (await send(member, hers, { fromName: 'Lumen Notes' })).json().message.sentBy,
    ).toBeNull();
    expect(seen.at(-1)?.fromName).toBe(MINIMAL.member.name);
  });

  it('replaces a yes that stands with the new one, the old ended as taken back', async () => {
    const again = await grant(member, hers, TEAMMATE_ID, null);
    expect(again.json().grant.endsAt).toBeNull();
    const { grants } = (await list(hers)).json();
    expect(grants.map((g: { endedHow: string | null }) => g.endedHow)).toEqual([null, 'taken']);
    expect((await send(asTeammate, hers)).statusCode).toBe(200);
  });

  it('ends at once when she takes it back, once, and nothing goes after', async () => {
    const [stands] = (await list(hers)).json().grants;
    expect((await takeBack(asTeammate, hers, stands.id)).statusCode).toBe(403);
    const taken = await takeBack(member, hers, stands.id);
    expect(taken.statusCode, taken.body).toBe(200);
    expect(taken.json().grant.endedHow).toBe('taken');
    const endedAt = taken.json().grant.endedAt;
    // Again changes nothing.
    expect((await takeBack(member, hers, stands.id)).json().grant.endedAt).toBe(endedAt);
    expect((await takeBack(member, hers, uuidv7())).statusCode).toBe(404);
    const refused = await send(asTeammate, hers);
    expect([refused.statusCode, refused.json().messageKey]).toEqual([
      403,
      'channels.errors.sendAsNotAllowed',
    ]);
    expect(await audited('ended')).toBeGreaterThanOrEqual(2);
  });

  it('ends by itself at its time, and says so', async () => {
    const given = (await grant(member, hers, TEAMMATE_ID, later(1))).json().grant;
    const em = t.app.orm.em.fork();
    const row = await em.findOneOrFail(SendAsEntity, { id: given.id });
    const past = later(-2);
    row.endsAt = past;
    await em.flush();
    expect((await send(asTeammate, hers)).statusCode).toBe(403);
    const ended = (await list(hers)).json().grants.find((g: { id: string }) => g.id === given.id);
    expect(ended).toMatchObject({ endedHow: 'time', endedAt: past.toISOString() });
  });

  it('ends when the member leaves the team', async () => {
    const given = (await grant(member, hers, WATCHER_ID, null)).json().grant;
    await t.app.orm.em
      .fork()
      .nativeDelete(AccountMember, { userId: WATCHER_ID, accountId: member.accountIds?.[0] });
    const ended = (await list(hers)).json().grants.find((g: { id: string }) => g.id === given.id);
    expect(ended).toMatchObject({ endedHow: 'removed' });
    expect(ended.endedAt).not.toBeNull();
  });

  it('sends as the address when the owner of an own address can no longer be found', async () => {
    const em = t.app.orm.em.fork();
    const ghost = uuidv7();
    const accountId = member.accountIds?.[0] as string;
    const line = em.create(LineEntity, {
      accountId,
      kind: 'email',
      address: 'ghost@lumen.example',
      capabilities: 'texts',
      purpose: 'founder',
      ownerId: ghost,
      hours: null,
      privateCodes: false,
      status: 'active',
      personal: true,
      signAs: 'person',
      createdAt: new Date(),
    });
    em.create(SendAsEntity, {
      accountId,
      lineId: line.id,
      memberId: TEAMMATE_ID,
      grantedBy: ghost,
      startsAt: new Date(),
      endsAt: null,
      endedAt: null,
      endedHow: null,
    });
    await em.flush();
    expect((await send(asTeammate, line.id)).statusCode).toBe(200);
    expect(seen.at(-1)?.fromName).toBeNull();
  });

  it('lets any member choose a shared address’s sender name, and her own has none', async () => {
    const sign = (who: object, line: string, body: object) =>
      call('PATCH', `${BASE}/lines/${line}`, who, body);
    expect((await send(asTeammate, shared, { fromName: 'Sam at Lumen' })).statusCode).toBe(200);
    expect(seen.at(-1)?.fromName).toBe('Sam at Lumen');
    const chosen = await sign(asTeammate, shared, { signAs: 'address' });
    expect(chosen.statusCode, chosen.body).toBe(200);
    expect(chosen.json().line.signAs).toBe('address');
    await send(asTeammate, shared, { fromName: 'Sam at Lumen' });
    expect(seen.at(-1)?.fromName).toBeNull();
    expect((await sign(asTeammate, shared, { signAs: 'person' })).json().line.signAs).toBe(
      'person',
    );
    // The rest of a line is still its owner's.
    expect((await sign(asTeammate, shared, { purpose: 'sales' })).statusCode).toBe(403);
    expect((await sign(asTeammate, shared, {})).statusCode).toBe(403);
    const own = await sign(member, hers, { signAs: 'address' });
    expect([own.statusCode, own.json().messageKey]).toEqual([400, 'channels.errors.signOwn']);
  });

  it('gives a member an address of their own, only for the Owner, and the same one again', async () => {
    // Their first name, no accents; their email's first word when they have no name; else "member".
    expect(ownName('Inés Okafor', 'x@example.com')).toBe('ines');
    expect(ownName('', 'Sam.Okafor@example.com')).toBe('sam');
    expect(ownName(null, '+@x.test')).toBe('member');
    const give = (who: object, id: string) =>
      call('POST', `${BASE}/members/${id}/address`, who, {});
    expect((await give(asTeammate, TEAMMATE_ID)).json().details).toEqual({
      right: 'channels.give_address',
    });
    const made = await give(member, TEAMMATE_ID);
    expect(made.statusCode, made.body).toBe(200);
    expect(made.json().line).toMatchObject({
      address: 'teammate@lumen.example',
      ownerId: TEAMMATE_ID,
      personal: true,
    });
    expect((await give(member, TEAMMATE_ID)).json().line.id).toBe(made.json().line.id);
    expect((await give(member, uuidv7())).json().messageKey).toBe('channels.errors.notMember');
    // It is theirs: she needs their yes to send from it.
    expect((await send(member, made.json().line.id)).statusCode).toBe(403);
  });

  it('has no address to give while no domain is ready', async () => {
    const em = t.app.orm.em.fork();
    await em.nativeDelete(LineEntity, { ownerId: TEAMMATE_ID, personal: true });
    await em.nativeUpdate(DomainEntity, { name: 'lumen.example' }, { status: 'wrong' });
    const res = await call('POST', `${BASE}/members/${TEAMMATE_ID}/address`, member, {});
    expect(res.json().messageKey).toBe('channels.errors.domainNotReady');
  });

  it('exports every yes, given and received', async () => {
    const people = { accountId: MINIMAL.account.id, userIds: [MINIMAL.member.id], subjects: {} };
    const rows = (await exportChannels(t.app.ctx(), people)).json['channels/send-as.json'];
    expect(rows.length).toBeGreaterThanOrEqual(4);
    expect(rows.every((r) => typeof r.memberId === 'string')).toBe(true);
    await deleteChannels(t.app.ctx(), { ...people, anonymousId: 'anon' });
    expect((await exportChannels(t.app.ctx(), people)).json['channels/send-as.json']).toEqual([]);
  });
});
