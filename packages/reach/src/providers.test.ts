// @vitest-environment node
import { defineProduct } from '@buffcore/config';
import type { OpsStatus } from '@buffcore/contracts/ops';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import type { AiConfig } from '@buffcore/modules/ai';
import { insertEvents } from '@buffcore/modules/events';
import { OpsService, seedService } from '@buffcore/modules/ops';
import {
  actAs,
  createProductTestApp,
  member,
  owner,
  type TestApp,
} from '@buffcore/modules/testing';
import { BUFFCORE_VERSION } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inboundLine, REFUSED_FOR_DOWN } from './email-in-rule.ts';
import {
  aiOf,
  heardOf,
  lastWorked,
  mailInHeard,
  mailInOf,
  mailOutOf,
  paymentsOf,
  statesOf,
  worstOf,
} from './providers.ts';
import extension from './server.ts';
import { answer, channelsActivity } from './test/channels-activity.ts';

/**
 * C-131: the services Reach depends on. BuffCore's Status answers for email out, the AI and payments
 * and Reach adds one line, Email in, judged once by `inboundLine`; the Owners' panel reads that same
 * answer, so the two never differ. It reads, sends nothing and never shows a key.
 */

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

const SECRET = 'a-shared-secret-nobody-may-see';

const ops = (over: Partial<OpsStatus> = {}): OpsStatus => ({
  checkedAt: '2026-11-18T09:20:00.000Z',
  windowMinutes: 15,
  processes: [],
  stores: [],
  ai: [],
  channels: [],
  backups: [],
  modules: [],
  ...over,
});
const line = (key: string, state: OpsStatus['modules'][number]['lines'][number]['state']) => ({
  key,
  name: key,
  state,
});

describe('one answer per service', () => {
  it('judges mail in by BuffCore’s shares, with a floor before Down so one odd mail never pages', () => {
    expect(inboundLine(undefined, undefined)).toBe('off');
    expect(inboundLine('Amazon SES', undefined)).toBe('unknown');
    expect(inboundLine('Amazon SES', { total: 0, failed: 0 })).toBe('unknown');
    expect(inboundLine('Amazon SES', { total: 10, failed: 1 })).toBe('healthy');
    expect(inboundLine('Amazon SES', { total: 10, failed: 2 })).toBe('degraded');
    // All refused is Down only from the floor: one or two in a quiet window are Degraded.
    expect(inboundLine('Amazon SES', { total: 1, failed: 1 })).toBe('degraded');
    expect(inboundLine('Amazon SES', { total: 2, failed: 2 })).toBe('degraded');
    expect(inboundLine('Amazon SES', { total: REFUSED_FOR_DOWN, failed: REFUSED_FOR_DOWN })).toBe(
      'down',
    );
    expect(inboundLine('Amazon SES', { total: 9, failed: 9 })).toBe('down');
  });

  it('reads opsStatus’s own shape: ai[] and channels[] with .state, and module lines', () => {
    const reading = ops({
      ai: [
        { provider: 'anthropic', state: 'healthy', calls: 5, failed: 0, lastCallAt: null },
        { provider: 'other', state: 'degraded', calls: 5, failed: 2, lastCallAt: null },
      ],
      channels: [
        {
          channel: 'push',
          state: 'healthy',
          services: [],
          messages: 1,
          failed: 0,
          lastTest: null,
        },
        {
          channel: 'email',
          state: 'down',
          services: ['ses'],
          messages: 4,
          failed: 4,
          lastTest: null,
        },
      ],
      modules: [
        { key: 'payments', name: 'Payments', lines: [line('payments.events', 'healthy')] },
        { key: 'reach', name: 'Reach', lines: [line('reach.email-in', 'degraded')] },
      ],
    });
    const states = statesOf(reading);
    // What Status heard, from its own counts (CONSOLE-11): the email channel, the AI's calls added up.
    expect(heardOf('email-out', reading)).toEqual({ total: 4, failed: 4 });
    expect(heardOf('ai', reading)).toEqual({ total: 10, failed: 2 });
    expect(heardOf('payments', reading)).toBeUndefined();
    expect(heardOf('email-out', ops())).toBeUndefined();
    expect(mailInHeard({ received: 0, refused: 9, last: '2026-11-18T09:19:00.000Z' })).toEqual({
      heard: { total: 9, failed: 9, at: '2026-11-18T09:19:00.000Z' },
    });
    expect(mailInHeard({ received: 12, refused: 0, last: null })).toEqual({
      heard: { total: 12, failed: 0 },
    });
    expect(mailInHeard({ received: 0, refused: 0, last: null })).toEqual({});
    // The AI providers are one line, the worst of them; email out is the email channel, not push.
    expect(states).toEqual({
      'email-out': 'down',
      'email-in': 'degraded',
      payments: 'healthy',
      ai: 'degraded',
    });
  });

  it('says Unknown, never Healthy, for a line Status doesn’t give, and Not set up without an AI provider', () => {
    expect(statesOf(ops())).toEqual({
      'email-out': 'unknown',
      'email-in': 'unknown',
      payments: 'unknown',
      ai: 'off',
    });
    expect(worstOf([])).toBe('off');
    expect(worstOf(['healthy', 'unknown', 'off'])).toBe('unknown');
    expect(worstOf(['off', 'down', 'degraded'])).toBe('down');
  });
});

describe('what is in use, and when it last worked', () => {
  const say = (key: string) =>
    ({
      'reach.providers.simulator': 'Mail simulator',
      'reach.providers.recorded': 'Recorded answers',
      'reach.providers.post': 'Mail webhook',
      'payments.status.mode.live': 'Live',
      'payments.status.mode.test': 'Test',
    })[key] ?? key;
  const stripe = (state: 'healthy' | 'off', value?: string) =>
    ops({
      modules: [
        {
          key: 'payments',
          name: 'Payments',
          lines: [{ ...line('payments.events', state), ...(value ? { value } : {}) }],
        },
      ],
    });

  it('names the mail service BuffCore sends through, a simulator without one, and nothing for none', () => {
    expect(mailOutOf('ses', say)).toEqual({ provider: 'Amazon SES', mode: 'live' });
    expect(mailOutOf('resend', say)).toEqual({ provider: 'Resend', mode: 'live' });
    expect(mailOutOf('smtp', say)).toEqual({ provider: 'SMTP', mode: 'live' });
    for (const mode of ['outbox', 'files'])
      expect(mailOutOf(mode, say)).toEqual({ provider: 'Mail simulator', mode: 'test' });
    expect(mailOutOf('none', say)).toEqual({});
  });

  it('names where mail comes in by its source, and nothing while the service is off', () => {
    expect(mailInOf('ses', say)).toEqual({ provider: 'Amazon SES', mode: 'live' });
    expect(mailInOf('post', say)).toEqual({ provider: 'Mail webhook', mode: 'live' });
    expect(mailInOf(undefined, say)).toEqual({});
  });

  it('names the AI providers, or the recorded answers a test reads, or nothing', () => {
    const providers = ops({
      ai: [
        { provider: 'anthropic', state: 'healthy', calls: 1, failed: 0, lastCallAt: null },
        { provider: 'elsewhere', state: 'healthy', calls: 1, failed: 0, lastCallAt: null },
      ],
    });
    expect(aiOf(true, providers, say)).toEqual({ provider: 'Recorded answers', mode: 'test' });
    expect(aiOf(false, providers, say)).toEqual({ provider: 'Anthropic, elsewhere', mode: 'live' });
    expect(aiOf(false, ops(), say)).toEqual({});
  });

  it('names Stripe with the mode Status gives, compared with BuffCore’s own words', () => {
    expect(paymentsOf(stripe('healthy', 'Live'), say)).toEqual({
      provider: 'Stripe',
      mode: 'live',
    });
    expect(paymentsOf(stripe('healthy', 'Test'), say)).toEqual({
      provider: 'Stripe',
      mode: 'test',
    });
    // A value it doesn't know (a refused key) names Stripe and claims no mode.
    expect(paymentsOf(stripe('healthy', 'Refused'), say)).toEqual({ provider: 'Stripe' });
    expect(paymentsOf(stripe('off'), say)).toEqual({});
    expect(paymentsOf(ops(), say)).toEqual({});
  });

  it('takes the latest time that is there, and gives no field for none', () => {
    expect(lastWorked([])).toEqual({});
    expect(lastWorked([null, undefined])).toEqual({});
    expect(
      lastWorked(['2026-11-18T09:10:00.000Z', new Date('2026-11-18T09:19:00.000Z'), null]),
    ).toEqual({ lastSuccess: '2026-11-18T09:19:00.000Z' });
  });
});

type Props = Record<string, string>;

/** A product with Email in set up and on (`inbound`), or with it left off, as the Owner does in Admin › Services. */
async function app(inbound: boolean) {
  const t = await createProductTestApp({
    product,
    modules: [...buffcoreModules(product, { ai }), channelsActivity, extension],
    settings: { reach: { sharedDomain: 'mail.test.example' } },
  });
  if (inbound) {
    const em = t.app.orm.em.fork();
    await seedService(em, 'inbound', {
      fields: { source: 'ses' },
      secrets: { sharedSecret: SECRET },
    });
    await em.nativeUpdate(OpsService, { key: 'inbound' }, { enabled: true });
  }
  return t;
}

const get = (t: TestApp, url: string, as: object | null = owner) =>
  t.server.inject({ method: 'GET', url, headers: as ? actAs(as as never) : {} });

const status = async (t: TestApp) => (await get(t, '/v1/admin/ops/status')).json() as OpsStatus;
const mailInLine = (s: OpsStatus) =>
  s.modules.find((m) => m.key === 'reach')?.lines.find((l) => l.key === 'reach.email-in');
const panel = async (t: TestApp) =>
  (await get(t, '/v1/ext/reach/admin/providers')).json() as {
    rows: {
      kind: string;
      status: string;
      provider?: string;
      mode?: string;
      lastSuccess?: string;
      heard?: { total: number; failed: number; at?: string };
    }[];
    checkedAt: string;
  };

describe('Email in on Operations › Status, with an inbound service on', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await app(true);
  });
  afterAll(() => t?.close());

  /** The inbound hook said something `minutes` ago, as BuffCore's own events say it. */
  const heard = async (
    name: 'inbound_mail_received' | 'inbound_mail_refused',
    minutes: number,
    n = 1,
  ) => {
    const props: Props =
      name === 'inbound_mail_received'
        ? { service: 'ses', size: 'small' }
        : { service: 'ses', kind: 'shape' };
    const at = new Date(Date.now() - minutes * 60_000);
    await insertEvents(
      t.app.ctx(),
      Array.from({ length: n }, () => ({
        id: uuidv7(),
        name,
        at,
        props,
        surface: 'api' as const,
        appVersion: 'test',
        platform: 'api' as const,
        locale: 'en',
      })),
    );
  };
  const clear = () =>
    t.app.orm.em
      .fork()
      .getConnection()
      .execute(
        `delete from events where name in ('inbound_mail_received', 'inbound_mail_refused')`,
      );

  it('reads Unknown in a quiet window, and says so, never Healthy and never a page', async () => {
    await clear();
    const l = mailInLine(await status(t));
    expect(l).toMatchObject({ state: 'unknown', value: 'None received in 15 minutes' });
    expect(l?.lastSeenAt ?? null).toBeNull();
  });

  it('is not Down for one refused mail in a quiet window, but is for a run of them with none received', async () => {
    await clear();
    await heard('inbound_mail_refused', 2);
    expect(mailInLine(await status(t))).toMatchObject({
      state: 'degraded',
      value: '1 of 1 refused in 15 minutes',
    });
    await heard('inbound_mail_refused', 1, REFUSED_FOR_DOWN - 1);
    expect(mailInLine(await status(t))).toMatchObject({
      state: 'down',
      value: `${REFUSED_FOR_DOWN} of ${REFUSED_FOR_DOWN} refused in 15 minutes`,
    });
  });

  it('is Healthy when mail arrives, and Degraded at 20% refused', async () => {
    await clear();
    await heard('inbound_mail_received', 3, 12);
    expect(mailInLine(await status(t))).toMatchObject({
      state: 'healthy',
      value: '12 received in 15 minutes',
    });
    await heard('inbound_mail_refused', 1, 3);
    expect(mailInLine(await status(t))).toMatchObject({
      state: 'degraded',
      value: '3 of 15 refused in 15 minutes',
    });
  });

  it('sees mail that stops arriving: what was heard long ago is Unknown now, with when it last heard', async () => {
    await clear();
    await heard('inbound_mail_received', 40, 5);
    const l = mailInLine(await status(t));
    expect(l?.state).toBe('unknown');
    expect(Date.now() - Date.parse(l?.lastSeenAt ?? '')).toBeGreaterThan(39 * 60_000);
  });

  it('is judged once: the panel’s Email in row is the Status line’s state, in every case', async () => {
    for (const [received, refused] of [
      [0, 0],
      [0, 1],
      [12, 0],
      [8, 2],
      [0, 5],
    ] as const) {
      await clear();
      if (received) await heard('inbound_mail_received', 2, received);
      if (refused) await heard('inbound_mail_refused', 2, refused);
      const line = mailInLine(await status(t));
      const row = (await panel(t)).rows.find((r) => r.kind === 'email-in');
      expect(row?.status).toBe(line?.state);
      // And what it heard, for the panel's banner: the same 15 minutes.
      expect(row?.heard?.total ?? 0).toBe(received + refused);
      expect(row?.heard?.failed ?? 0).toBe(refused);
    }
  });

  it('lists the four services in one order, in use and live, with what each last did', async () => {
    await clear();
    answer.items = [
      {
        accountId: uuidv7(),
        lines: 1,
        lastSent: '2026-11-18T09:19:00.000Z',
        lastReceived: '2026-11-18T09:10:00.000Z',
      },
      {
        accountId: uuidv7(),
        lines: 1,
        lastSent: '2026-11-18T09:15:00.000Z',
        lastReceived: '2026-11-18T09:16:00.000Z',
      },
    ];
    const { rows, checkedAt } = await panel(t);
    expect(rows.map((r) => r.kind)).toEqual(['email-out', 'email-in', 'payments', 'ai']);
    expect(Date.parse(checkedAt)).toBeGreaterThan(Date.now() - 60_000);
    const [out, into, pay, assistant] = rows;
    // The latest send and the latest receive across workspaces; mail in names its source.
    expect(out?.lastSuccess).toBe('2026-11-18T09:19:00.000Z');
    expect(into).toMatchObject({
      provider: 'Amazon SES',
      mode: 'live',
      lastSuccess: '2026-11-18T09:16:00.000Z',
    });
    // No payments package here: Status gives no line, so Unknown, with nothing invented about it.
    expect(pay).toEqual({ kind: 'payments', status: 'unknown' });
    // Development and tests answer from recorded answers, and mail goes to a simulator, both test.
    expect(assistant).toMatchObject({ provider: 'Recorded answers', mode: 'test' });
    expect(out).toMatchObject({ provider: 'Mail simulator', mode: 'test' });
    answer.items = [];
  });

  it('says the server’s mail settings as the host set them: the shared domain and the footer (C-139)', async () => {
    const read = (await get(t, '/v1/ext/reach/admin/providers')).json();
    expect(read.mail).toEqual({ footer: true, sharedDomain: 'mail.test.example' });
    // Development's placeholder, when the host set none, is said as such; a footer turned off is off.
    const plain = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product, { ai }), channelsActivity, extension],
      settings: { reach: { footer: false } },
    });
    try {
      expect((await get(plain, '/v1/ext/reach/admin/providers')).json().mail).toEqual({
        footer: false,
        sharedDomain: 'mail.reach.example',
        devDefault: true,
      });
    } finally {
      await plain.close();
    }
  });

  it('never returns a key or a token, and is the Owners’: a member is refused', async () => {
    const owners = await get(t, '/v1/ext/reach/admin/providers');
    expect(owners.statusCode).toBe(200);
    expect(owners.body).not.toContain(SECRET);
    expect(owners.body).not.toMatch(/secret|token|apikey/i);
    expect((await get(t, '/v1/ext/reach/admin/providers', member)).statusCode).toBe(403);
    expect((await get(t, '/v1/ext/reach/admin/providers', null)).statusCode).toBe(401);
  });
});

describe('Email in with no inbound service on', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await app(false);
  });
  afterAll(() => t?.close());

  it('is Off on Status and Not set up on the panel, with nothing in use and no times', async () => {
    expect(mailInLine(await status(t))).toMatchObject({ state: 'off' });
    const row = (await panel(t)).rows.find((r) => r.kind === 'email-in');
    expect(row).toEqual({ kind: 'email-in', status: 'off' });
  });
});
