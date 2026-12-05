/**
 * The services Reach depends on, as the console reads them (C-131). Two halves of one reading:
 * Reach's own facts (which service is in use, test or live, when it last worked, and for mail in
 * its last 15 minutes), and what BuffCore's Status reads in the same 15 minutes (email and the AI
 * by their traffic, Stripe events by the worker's last read, and when Email in's hook last heard).
 * The panel takes each service's state from the second, so the two never disagree. No last
 * failure: the route has none until BuffCore ties an error group to a service. Made up; no keys,
 * ever. `ape prototype data` reads this.
 */
import { NOW } from './ledger.ts';

export interface ProviderRec {
  kind: 'email-out' | 'email-in' | 'payments' | 'ai';
  /** The service by its own name, as BuffCore's Status names it ("Anthropic", "Amazon SES"). */
  provider?: string;
  mode?: 'test' | 'live';
  lastSuccess?: string;
  /** Email in only: mail that reached the inbound hook in the last 15 minutes, and how much failed. */
  inbound?: { total: number; failed: number };
}

type Seen = 'healthy' | 'degraded' | 'down' | 'unknown' | 'off';

/** What BuffCore's Status read in the same 15 minutes. */
export interface Reading {
  email: { status: Seen; total: number; failed: number };
  ai: { status: Seen; total: number; failed: number };
  /** `@buffcore/payments`' "Stripe events": healthy within 5 minutes of a read, off while off. */
  stripe: Seen;
  /** Reach's Email in line: when the hook last heard anything, taken in or not (`lastSeenAt`). */
  heardAt?: string;
}

export interface Scenario {
  services: readonly ProviderRec[];
  reading: Reading;
  /** Where it runs, when not production: the console's bar says so. */
  env?: 'development';
  /** No balances by design: a self-hosted Reach is free, and whoever runs it pays (Q16). */
  balances?: false;
}

/** Minutes before the prototype's now, as an ISO time. */
export const before = (minutes: number) =>
  new Date(Date.parse(NOW) - minutes * 60_000).toISOString();

const healthy: Reading = {
  email: { status: 'healthy', total: 31, failed: 0 },
  ai: { status: 'healthy', total: 46, failed: 0 },
  stripe: 'healthy',
};

/** Everything set up and live, each worked within the hour. */
export const working: Scenario = {
  reading: healthy,
  services: [
    {
      kind: 'email-out',
      provider: 'Amazon SES',
      mode: 'live',
      lastSuccess: before(1),
    },
    // Mail to founders' own domains arrives through SES's receiving, then BuffCore's inbound hook.
    {
      kind: 'email-in',
      provider: 'Amazon SES',
      mode: 'live',
      lastSuccess: before(4),
      inbound: { total: 12, failed: 0 },
    },
    { kind: 'payments', provider: 'Stripe', mode: 'live', lastSuccess: before(52) },
    { kind: 'ai', provider: 'Anthropic', mode: 'live', lastSuccess: before(2) },
  ],
};

const change = (s: Scenario, kind: ProviderRec['kind'], to: (p: ProviderRec) => ProviderRec) =>
  s.services.map((p) => (p.kind === kind ? to(p) : p));

/** Email out down: SES refused every send for the last 16 minutes, so Status says Down. */
export const failing: Scenario = {
  reading: { ...healthy, email: { status: 'down', total: 23, failed: 23 } },
  services: change(working, 'email-out', (p) => ({ ...p, lastSuccess: before(16) })),
};

/** Payments not set up yet: no Stripe account connected, so Stripe events is Off. */
export const paymentsOff: Scenario = {
  reading: { ...healthy, stripe: 'off' },
  services: change(working, 'payments', () => ({ kind: 'payments' })),
};

/** A self-hosted server: no balances by design, so payments stay off and that is no fault (Q16). */
export const ownServer: Scenario = { ...paymentsOff, balances: false };

/**
 * Development, as the route reads it: mail out on the simulator, Stripe's test mode, the recorded
 * answers, and no inbound service on, so Email in isn't set up. Email in has no test mode: it is
 * Amazon SES or the mail webhook, live, or not set up. With no mail service on, BuffCore's email
 * channel is Off, so Email out is Not set up beside the simulator, and its line leads (CONSOLE-12).
 */
export const development: Scenario = {
  env: 'development',
  reading: { ...healthy, email: { status: 'off', total: 0, failed: 0 } },
  services: working.services.map((p) =>
    p.kind === 'email-in'
      ? { kind: 'email-in' }
      : {
          ...p,
          mode: 'test',
          ...(p.kind === 'email-out' ? { provider: 'Mail simulator' } : {}),
          ...(p.kind === 'ai' ? { provider: 'Recorded answers' } : {}),
        },
  ),
};

/** Live, but Stripe still in test mode: money founders add isn't real. */
export const paymentsTest: Scenario = {
  reading: healthy,
  services: change(working, 'payments', (p) => ({ ...p, mode: 'test' })),
};

/**
 * Email in down: BuffCore proved all 9 messages of the last 15 minutes, and Reach took none in (a
 * request refused for its signature never counts: anyone can send one). The hook heard the last a
 * minute ago.
 */
export const mailInDown: Scenario = {
  reading: { ...healthy, heardAt: before(1) },
  services: change(working, 'email-in', (p) => ({
    ...p,
    lastSuccess: before(17),
    inbound: { total: 9, failed: 9 },
  })),
};

/** Email in struggling: 3 of the last 15 minutes' 12 messages weren't taken in, which pages nobody. */
export const mailInDegraded: Scenario = {
  reading: { ...healthy, heardAt: before(2) },
  services: change(working, 'email-in', (p) => ({
    ...p,
    lastSuccess: before(2),
    inbound: { total: 12, failed: 3 },
  })),
};

/** Email in not set up: no domain receives through SES yet, so Reach's line is Off. */
export const mailInOff: Scenario = {
  reading: healthy,
  services: change(working, 'email-in', () => ({ kind: 'email-in' })),
};

/** Every scenario the scenes draw, for the test that each fits the route's answer. */
export const scenarios = {
  working,
  failing,
  paymentsOff,
  ownServer,
  development,
  paymentsTest,
  mailInDown,
  mailInDegraded,
  mailInOff,
};
