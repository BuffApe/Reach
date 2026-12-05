// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { migrateUp, revertModule } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { type AiConfig, MODELS } from '@buffcore/modules/ai';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION, offered } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SiteProfileEntity } from './entity.ts';
import { MARKUP_PERCENT } from './markup.ts';
import { deleteReach, exportReach } from './privacy.ts';
import { NOTHING_UNDERSTOOD, readWebsite } from './purpose.ts';
import extension from './server.ts';
import { READ_COST_CENTS, scrub } from './site.ts';
import { channelsEvent, STAND_IN_GRANT } from './test/channels-event.ts';

// This package tests its own small product, independent of the sample product's settings.
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys', 'ai'],
  extensions: {
    reach: { package: 'reach-extension', reads: ['content', 'contact'], hosts: [] },
    channels: STAND_IN_GRANT,
  },
});

const reading = {
  businessName: 'Lumen Notes',
  line: 'Notes that sort themselves.',
  tone: 'Friendly and plain',
  questions: ['Does it work offline?'],
};
const usage = { inputTokens: 2_000, outputTokens: 200 };
const ai: AiConfig = {
  classes: { reach: { providers: ['anthropic'] } },
  profiles: {
    'reach.read_website': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 600, timeoutMs: 20_000 },
    },
  },
  fixtures: {
    'reach.read_website': [
      // The site's own contact details are taken out before the AI reads it.
      { when: { text: 'Lumen Notes. Write to or call .' }, output: reading, usage },
      { when: { text: 'Lumen Notes.' }, output: reading, usage },
      // A page that is not about a business: nothing understood, so the three questions.
      { when: { text: 'Cat pictures.' }, output: { ...reading, businessName: '' }, usage },
      {
        when: { text: 'A very long answer.' },
        output: { ...reading, line: 'x'.repeat(400) },
        usage,
      },
    ],
  },
};

describe('reach', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai }), channelsEvent, extension],
    });
  });
  afterAll(() => t?.close());

  const call = (
    method: 'GET' | 'POST' | 'PATCH',
    url: string,
    as: object | null = member,
    payload?: object,
  ) =>
    t.server.inject({
      method,
      url,
      headers: as ? actAs(as as never) : {},
      ...(payload ? { payload } : {}),
    });
  const read = (text: string, as: object = member) =>
    call('POST', '/v1/ext/reach/site/read', as, { text });
  const rows = () => t.app.orm.em.fork().find(SiteProfileEntity, {});

  it('round-trips its migrations: up, down, up', async () => {
    const set = t.app.migrationSets().find(({ module }) => module === 'reach');
    expect(set).toBeDefined();
    if (!set) throw new Error('Missing extension migration');
    const em = t.app.orm.em.fork();
    const down = await revertModule(em, set);
    expect(down.length).toBeGreaterThan(0);
    for (const table of ['reach_site_profile', 'reach_first_email', 'reach_balance_entry']) {
      expect(await em.execute('select to_regclass(?) as name', [table])).toEqual([{ name: null }]);
    }
    expect(await migrateUp(em, [set])).toEqual(down.reverse());
    expect((await call('GET', '/v1/ext/reach/site')).json()).toEqual({ profile: null });
  });

  it('offers the profile, the balance and the next step to other packages, and asks knowledge, channels, contacts and topup by key, with no host', () => {
    const offers = [
      'reach.get_site',
      'reach.get_balance',
      'reach.reserve_balance',
      'reach.settle_balance',
      'reach.reverse_balance',
      'reach.carry_ai_cost',
      'reach.setup_next',
      // Where a workspace writes to Reach's team, which `flows` says when its team paused a workspace (C-130).
      'reach.get_support',
    ];
    expect(extension.extension?.offers).toEqual(offers);
    for (const key of offers) expect(offered(t.app, key)).toBe(true);
    expect(extension.extension?.uses).toEqual([
      'knowledge.remember',
      'channels.list_lines',
      'channels.list_messages',
      'channels.list_domains',
      // Whether the server sends only from its own address (C-144).
      'channels.sending_from',
      // How many addresses and when each workspace last sent and received: the console's list (C-128).
      'channels.list_workspace_activity',
      'channels.add_line',
      'channels.send',
      'contacts.audience',
      'flows.home_tile',
      // The console's sending health, and Reach's own Pause and Resume, which `flows` holds (C-130).
      'channels.list_sending_counts',
      'flows.list_sending',
      'flows.pause_workspace_sending',
      'flows.resume_workspace_sending',
      'topup.create_checkout',
      'topup.check_checkout',
      // Gives a paid line back, one idempotency key for each press (C-129).
      'payments.refund_line',
      'topup.list_failed_checkouts',
    ]);
    expect(extension.extension?.reads).toEqual(['content', 'contact']);
    expect(extension.extension?.hosts).toEqual([]);
  });

  it('reads a website text and charges the read, with the 20% added, to the starter credit', async () => {
    const made = await read('Lumen Notes.');
    expect(made.statusCode, made.body).toBe(200);
    expect(made.json()).toEqual({
      status: 'read',
      profile: { ...reading, source: 'website', edited: false, readCostCents: 1 },
    });
    const balance = (await call('GET', '/v1/ext/reach/balance')).json();
    expect(balance).toMatchObject({ balanceCents: 199, level: 'ok', freeLeft: null });
    // The read is a draw on the ledger, under the starter credit it came out of.
    expect(
      balance.entries.map(({ what, kind, cents }: Record<string, unknown>) => [what, kind, cents]),
    ).toEqual([
      ['site', 'draw', 1],
      ['starter', 'credit', 200],
    ]);
    const calls = await t.app.orm.em
      .fork()
      .execute("select status, purpose from ai_calls where purpose = 'reach.read_website'");
    expect(calls).toEqual([{ status: 'ok', purpose: 'reach.read_website' }]);
  });

  it("takes the site's own email address and phone number out before the AI reads it", async () => {
    const made = await read('Lumen Notes. Write to hello@lumen.example or call +1 (555) 010-2030.');
    expect(made.statusCode, made.body).toBe(200);
    expect(made.json().status).toBe('read');
  });

  it.each([
    ['a page that is not about a business', 'Cat pictures.'],
    ['an answer with a line that is too long', 'A very long answer.'],
    ['a page the AI has no answer for', 'Something else entirely.'],
  ])('answers unreadable, charging nothing, for %s', async (_what, text) => {
    const before = (await rows())[0]?.readCostCents;
    const answer = await read(text);
    expect(answer.statusCode, answer.body).toBe(200);
    expect(answer.json()).toEqual({ status: 'unreadable' });
    expect((await rows())[0]?.readCostCents).toBe(before);
  });

  it('refuses an empty text, an operator, and a caller who is not signed in', async () => {
    expect((await read('   ')).statusCode).toBe(400);
    expect((await read('Lumen Notes.', owner)).statusCode).toBe(403);
    expect((await call('GET', '/v1/ext/reach/site', owner)).statusCode).toBe(403);
    expect((await call('GET', '/v1/ext/reach/balance', owner)).statusCode).toBe(403);
    expect((await call('PATCH', '/v1/ext/reach/site', owner, { tone: 'x' })).statusCode).toBe(403);
    expect((await call('GET', '/v1/ext/reach/site', null)).statusCode).toBe(401);
  });

  it('refuses answers with no name, a blank name, or a name over its limit, and saves nothing', async () => {
    const before = (await rows()).length;
    const answers = { what: 'Notes that sort themselves.', who: 'People who keep too many notes.' };
    const post = (extra: object) =>
      call('POST', '/v1/ext/reach/site/answers', member, { ...answers, ...extra });
    expect((await post({})).statusCode).toBe(400);
    expect((await post({ name: '' })).statusCode).toBe(400);
    expect((await post({ name: '   ' })).statusCode).toBe(400);
    expect((await post({ name: 'x'.repeat(121) })).statusCode).toBe(400);
    expect((await rows()).length).toBe(before);
  });

  it('saves the name she typed, trimmed, as the business name', async () => {
    const saved = await call('POST', '/v1/ext/reach/site/answers', member, {
      name: '  Lumen Notes ',
      what: 'Notes that sort themselves.',
      who: 'People who keep too many notes.',
    });
    expect(saved.statusCode, saved.body).toBe(200);
    expect(saved.json().profile).toMatchObject({
      businessName: 'Lumen Notes',
      source: 'questions',
    });
    expect((await call('GET', '/v1/ext/reach/site')).json().profile.businessName).toBe(
      'Lumen Notes',
    );
  });

  it('edits only what is sent, and answers 404 when there is nothing to edit', async () => {
    const same = await call('PATCH', '/v1/ext/reach/site', member, {});
    expect(same.json().profile.edited).toBe(false);
    const fixed = await call('PATCH', '/v1/ext/reach/site', member, { businessName: ' Lumen ' });
    expect(fixed.json().profile).toMatchObject({ businessName: 'Lumen', edited: true });
    await t.app.orm.em.fork().nativeDelete(SiteProfileEntity, {});
    expect((await call('PATCH', '/v1/ext/reach/site', member, { tone: 'Warm' })).statusCode).toBe(
      404,
    );
  });

  it('exports and deletes only the requested account through its privacy handlers', async () => {
    const otherAccount = '01928c6e-0000-7000-8000-00000000ffff';
    const em = t.app.orm.em.fork();
    em.create(SiteProfileEntity, {
      accountId: otherAccount,
      ...reading,
      source: 'website',
      edited: false,
      readCostCents: 1,
      knowledgeMovedAt: null,
    });
    await em.flush();
    expect(
      (
        await call('POST', '/v1/ext/reach/site/answers', member, {
          name: 'Lumen',
          what: 'A',
          who: 'B',
        })
      ).statusCode,
    ).toBe(200);
    const people = { accountId: MINIMAL.account.id, userIds: [MINIMAL.member.id], subjects: {} };
    const exported = await exportReach(t.app.ctx(), people);
    expect(exported.json['reach/site-profile.json']).toHaveLength(1);
    expect(exported.json['reach/site-profile.json'][0]).toMatchObject({ source: 'questions' });
    await deleteReach(t.app.ctx(), { ...people, anonymousId: 'anon' });
    expect((await exportReach(t.app.ctx(), people)).json['reach/site-profile.json']).toEqual([]);
    expect((await rows()).map(({ accountId }) => accountId)).toEqual([otherAccount]);
  });
});

describe('what the read is made of', () => {
  it('draws a cent, which covers the worst case: the longest text and answer, plus the 20%', () => {
    const price = MODELS.find(({ model }) => model === 'claude-haiku-5-5')?.prices;
    if (!price) throw new Error('The model catalog no longer prices the read');
    // Prices are USD per million tokens, so a token costs `price` micro-dollars. The longest text
    // is 20,000 characters (at worst a token a character) and the answer is capped at 600 tokens.
    const worstMicroUsd = (20_000 * price.input + 600 * price.output) * (1 + MARKUP_PERCENT / 100);
    expect(worstMicroUsd / 10_000).toBeLessThanOrEqual(READ_COST_CENTS);
    expect(READ_COST_CENTS).toBe(1);
  });

  it('takes out email addresses and phone numbers, and keeps the words', () => {
    expect(scrub('Hi  hello@lumen.example  call +1 (555) 010-2030 now')).toBe('Hi call now');
    expect(scrub('Open 9 to 5, since 2019. 12 notes.')).toBe('Open 9 to 5, since 2019. 12 notes.');
  });

  it('is a purpose of the reach class whose check refuses an empty or over-long answer', () => {
    expect(readWebsite.key).toBe('reach.read_website');
    expect(readWebsite.class).toBe('reach');
    expect(readWebsite.check?.(reading)).toBeUndefined();
    expect(readWebsite.check?.(NOTHING_UNDERSTOOD)).toMatch(/no business/);
    expect(readWebsite.check?.({ ...reading, line: 'x'.repeat(301) })).toMatch(/too long/);
    expect(readWebsite.fallback?.({})).toBe(NOTHING_UNDERSTOOD);
    expect(readWebsite.prompt?.({ text: 'Hello' }, { locale: 'en' })).toContain('Hello');
  });
});
