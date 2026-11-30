// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import { insertEvents } from '@buffcore/modules/events';
import { onSignup } from '@buffcore/modules/identity';
import {
  actAs,
  createProductTestApp,
  MINIMAL,
  member,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { drainJobs } from '@buffcore/server/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerAdapter } from '../../channels/src/adapter.ts';
import { emailSimulator } from '../../channels/src/email.ts';
import channels from '../../channels/src/server.ts';
import { simulateInbound } from '../../channels/src/simulate-inbound.ts';
import { FOOTER } from './first-email.ts';
import { reserve, reverse, settle, spend } from './ledger.ts';
import { costOf, MEASURES } from './measure-events.ts';
import extension from './server.ts';

// This package tests its own small product, independent of the sample product's settings.
const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys', 'ai'],
  extensions: {
    reach: { package: 'reach-extension', reads: ['content', 'contact'], hosts: [] },
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
  },
});
const ai: AiConfig = {
  classes: { reach: { providers: ['anthropic'] } },
  profiles: {
    'reach.welcome_draft': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 400, timeoutMs: 20_000 },
    },
  },
  fixtures: {},
};

const DOMAIN = 'mail.test.example';
const ACCOUNT = MINIMAL.account.id;
/** The workspace signed up ten minutes ago. */
const SIGNED_UP = new Date(Date.now() - 600_000);

type Said = { name: string; props: Record<string, string | number | boolean> };

describe('the success numbers', () => {
  let t: TestApp;

  beforeAll(async () => {
    registerAdapter(emailSimulator);
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai }), channels, extension],
      settings: { channels: { footer: FOOTER }, reach: { sharedDomain: DOMAIN } },
    });
  });
  afterAll(() => t?.close());

  const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(member as never),
      ...(payload ? { payload } : {}),
    });
  /** What Reach said about the workspace, oldest first, once the subscribers have run. */
  const said = async (name?: string): Promise<Said[]> => {
    await drainJobs(t.app);
    const rows = await t.app.orm.em
      .fork()
      .execute<(Said & { account_id: string; subject_type: string })[]>(
        "select name, props, account_id, subject_type from events where name like 'reach.%' order by at, id",
      );
    // Every one belongs to the workspace, and is about it or about a message (an ID, never its words).
    for (const row of rows) {
      expect(row.account_id).toBe(ACCOUNT);
      expect(['workspace', 'message']).toContain(row.subject_type);
    }
    return rows
      .filter((row) => !name || row.name === name)
      .map(({ name: said, props }) => ({ name: said, props }));
  };
  /** What `channels` says of a message: its status changed. */
  const status = (
    messageId: string,
    direction: 'in' | 'out',
    state: string,
    props: Record<string, string> = { account: ACCOUNT },
  ) =>
    insertEvents(t.app.ctx(), [
      {
        id: uuidv7(),
        name: 'channels.message_status',
        at: new Date(),
        props: { channel: 'email', direction, status: state, ...props },
        subject: { type: 'message', id: messageId },
        surface: 'api',
        appVersion: '1',
        platform: 'api',
        locale: 'en',
      },
    ]);

  it('says a workspace signed up when identity gives it an account, and nothing else', async () => {
    const answers = [...onSignup.answers(t.app)];
    expect(answers.map(([subscriber]) => subscriber)).toContain('reach');
    const [, answer] = answers.find(([subscriber]) => subscriber === 'reach') ?? [];
    await t.app.orm.em.fork().transactional((tx) =>
      answer?.(
        { ...t.app.ctx(), em: tx },
        {
          accountId: ACCOUNT,
          userId: MINIMAL.member.id,
          at: SIGNED_UP,
          cookies: {},
        },
      ),
    );
    expect(await said()).toEqual([{ name: MEASURES.signedUp, props: {} }]);
  });

  it('measures the first message from sign-up, once, in seconds, with no word of it', async () => {
    expect(await said(MEASURES.firstMessage)).toEqual([]);
    const answers = await call('POST', '/v1/ext/reach/site/answers', {
      name: 'Lumen Notes',
      what: 'Notes that sort themselves.',
      who: 'People who keep too many notes.',
      voice: 'Friendly and plain',
    });
    expect(answers.statusCode, answers.body).toBe(200);
    expect((await call('POST', '/v1/ext/reach/first-email/draft', {})).statusCode).toBe(200);
    expect((await call('POST', '/v1/ext/reach/first-email/send', {})).statusCode).toBe(200);

    const [first, ...rest] = await said(MEASURES.firstMessage);
    expect(rest).toEqual([]);
    expect(Object.keys(first?.props ?? {}).sort()).toEqual(['channel', 'seconds']);
    expect(first?.props.channel).toBe('email');
    expect(Number(first?.props.seconds)).toBeGreaterThanOrEqual(600);
    expect(Number(first?.props.seconds)).toBeLessThan(700);

    // Another send changes the first message's number not at all.
    expect((await call('POST', '/v1/ext/reach/first-email/send', {})).statusCode).toBe(200);
    expect(await said(MEASURES.firstMessage)).toHaveLength(1);
  });

  it('counts the first email as a send, and a reply that arrives as a reply, each once', async () => {
    expect(await said(MEASURES.sendCounted)).toEqual([
      { name: MEASURES.sendCounted, props: { channel: 'email' } },
    ]);
    expect(await said(MEASURES.replyCounted)).toEqual([]);

    const lines = (await call('GET', '/v1/ext/channels/lines')).json().items;
    const arrived = await simulateInbound(t.app, ACCOUNT, {
      to: lines[0].address,
      from: 'ana@example.com',
      subject: 'Thanks',
      body: 'Thanks, this is useful.',
    });
    expect(arrived).toBe('stored');
    expect(await said(MEASURES.replyCounted)).toEqual([
      { name: MEASURES.replyCounted, props: { channel: 'email' } },
    ]);
  });

  it('counts a message once however often its status changes, and counts only what went out or came in', async () => {
    const message = uuidv7();
    // Queued is not sent; sent and then delivered are one send; a bounce is no send.
    await status(message, 'out', 'queued');
    await status(message, 'out', 'sent');
    await status(message, 'out', 'delivered');
    await status(uuidv7(), 'out', 'bounced');
    await status(uuidv7(), 'out', 'complained');
    expect(await said(MEASURES.sendCounted)).toHaveLength(2);
    // Told again, or told by someone with no workspace, it is not counted.
    await status(message, 'out', 'delivered');
    await status(uuidv7(), 'out', 'sent', {});
    expect(await said(MEASURES.sendCounted)).toHaveLength(2);
    expect(await said(MEASURES.replyCounted)).toHaveLength(1);
  });

  it('records what each draw and reversal cost us, with the markup taken off, by month', async () => {
    const before = (await said(MEASURES.cost)).length;
    const month = new Date().getUTCFullYear() * 100 + new Date().getUTCMonth() + 1;
    // Reserved and settled (a send), drawn at once (a read), and given back (a bounce).
    const held = await reserve(t.app.ctx(), ACCOUNT, {
      cents: 12,
      what: 'update',
      toSelf: false,
      reference: 'cost-1',
    });
    if (held.status !== 'reserved') throw new Error('the hold was refused');
    expect((await settle(t.app.ctx(), ACCOUNT, held.reservationId, 12)).drawnCents).toBe(12);
    // Settling again draws nothing more, and says nothing more.
    await settle(t.app.ctx(), ACCOUNT, held.reservationId, 12);
    expect(await spend(t.app.ctx(), ACCOUNT, 'site', 6, 'cost-site')).toBe(6);
    expect(await spend(t.app.ctx(), ACCOUNT, 'site', 6, 'cost-site')).toBe(6);
    const [draw] = await t.app.orm.em
      .fork()
      .execute<{ id: string }[]>(
        "select id from reach_balance_entry where kind = 'draw' and reference = 'cost-site'",
      );
    await reverse(t.app.ctx(), ACCOUNT, draw?.id ?? '');

    const costs = (await said(MEASURES.cost)).slice(before).map(({ props }) => props);
    expect(costs).toEqual([
      { month, what: 'update', chargedCents: 12, costCents: 10 },
      { month, what: 'site', chargedCents: 6, costCents: 5 },
      { month, what: 'site', chargedCents: -6, costCents: -5 },
    ]);
    // 1,000 emails at $0.10 plus 20% is $0.12: the cost gets the 10 back out of the 12.
    expect(costOf(12)).toBe(10);
    expect(costOf(1)).toBe(0.8333);
  });

  it('never writes anything but names and numbers', async () => {
    for (const row of await said()) {
      for (const value of Object.values(row.props)) {
        expect(['number', 'string']).toContain(typeof value);
      }
      expect(
        Object.keys(row.props).filter((key) => /body|subject|text|name|email/i.test(key)),
      ).toEqual([]);
    }
  });
});
