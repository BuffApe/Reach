import { actAs, createProductTestApp, member, type TestApp } from '@buffcore/modules/testing';
import { TOPUP_PLANS } from 'reach-extension';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import composition, { identity } from './app.ts';
import { topupCatalog, type topupPayments } from './topup-plans.ts';

describe('the API', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp(composition);
  });
  afterAll(async () => t?.close());

  it('tells the signed-in member who they are, and no one else', async () => {
    const me = await t.server.inject({ url: '/v1/me', headers: actAs(member) });
    expect(me.json().user.id).toBe(member.id);
    expect((await t.server.inject({ url: '/v1/me' })).statusCode).toBe(401);
  });

  it('calls an account a workspace, with Teammate and Watcher beside the Owner', () => {
    expect(identity.accountKind).toBe('workspace');
    expect(Object.keys(identity.accountRoles).sort()).toEqual(['teammate', 'watcher']);
  });

  it('puts "Sent with BuffApe Reach" under every email, always on (Q12)', () => {
    expect(composition.settings?.channels).toMatchObject({ footer: 'Sent with BuffApe Reach' });
  });

  it('sells one one-off plan for each top-up amount, each a top-up line, named in both languages (C-094)', () => {
    const settings = composition.settings?.payments as typeof topupPayments;
    expect(Object.keys(settings.plans)).toEqual(['topup-10', 'topup-20', 'topup-50', 'topup-100']);
    expect(Object.values(settings.lineTypes)).toEqual(['topup', 'topup', 'topup', 'topup']);
    expect(Object.keys(TOPUP_PLANS).map(Number)).toEqual([1_000, 2_000, 5_000, 10_000]);
    for (const plan of Object.values(settings.plans)) {
      expect(topupCatalog.en).toHaveProperty([plan.name]);
      expect(topupCatalog.es).toHaveProperty([plan.name]);
    }
  });

  it("asks a founder to add the email service's records for her own domain, found at once in development (C-011, C-097)", async () => {
    const as = { headers: actAs(member) };
    const named = await t.server.inject({
      method: 'POST',
      url: '/v1/ext/channels/domains',
      payload: { name: 'lumennotes.example' },
      ...as,
    });
    expect(named.statusCode, named.body).toBe(200);
    const { domain } = named.json();
    // Development uses the fake email service: SES's six records, made up (nothing asks AWS).
    expect(domain.service).toBe('ses');
    expect(
      domain.records.map((r: { purpose: string; type: string; name: string }) => [
        r.purpose,
        r.type,
        r.name,
      ]),
    ).toEqual([
      ['sign', 'CNAME', 'a1sample._domainkey.lumennotes.example'],
      ['sign', 'CNAME', 'b2sample._domainkey.lumennotes.example'],
      ['sign', 'CNAME', 'c3sample._domainkey.lumennotes.example'],
      ['bounces', 'MX', 'mail.lumennotes.example'],
      ['allowed', 'TXT', 'mail.lumennotes.example'],
      ['policy', 'TXT', '_dmarc.lumennotes.example'],
    ]);
    const checked = await t.server.inject({
      method: 'POST',
      url: `/v1/ext/channels/domains/${domain.id}/check`,
      payload: {},
      ...as,
    });
    expect(checked.json().domain.status).toBe('ready');
  });

  it("reaches the product's own storage, named in .env.example", async () => {
    const health = await t.server.inject({ url: '/health' });
    expect(health.json().checks.storage).toBe('ok');
  });
});
