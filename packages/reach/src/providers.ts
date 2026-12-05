import { type OpsStatus, type StatusState, WORST_FIRST } from '@buffcore/contracts/ops';
import { AI_SQL } from '@buffcore/modules/ai';
import { emailMode, opsStatus, serviceConfig } from '@buffcore/modules/ops';
import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { heard as heardIn } from './email-in-status.ts';
import { hostMail } from './first-email.ts';
import { PROVIDER_KINDS, type providerRow } from './providers-contract.ts';
import { activityOf } from './workspaces.ts';

type Kind = (typeof PROVIDER_KINDS)[number];
type Row = z.infer<typeof providerRow>;
type InUse = Pick<Row, 'provider' | 'mode'>;
type Heard = NonNullable<Row['heard']>;
type Say = (key: string) => string;

/** The services BuffCore sends mail through, and the AI providers, by their own names. */
const NAMES: Record<string, string> = {
  ses: 'Amazon SES',
  resend: 'Resend',
  smtp: 'SMTP',
  anthropic: 'Anthropic',
};

/** The worst of several states, by BuffCore's own order (`WORST_FIRST`); none at all is `off`. */
export function worstOf(states: readonly StatusState[]): StatusState {
  const rank = (s: StatusState) => WORST_FIRST.indexOf(s);
  return [...states].sort((a, b) => rank(a) - rank(b))[0] ?? 'off';
}

/** Reach's group on Status, and the line it adds there: Email in. */
const REACH = 'reach';
const EMAIL_IN = 'reach.email-in';
const STRIPE_EVENTS = 'payments.events';

const lineOf = (ops: OpsStatus, group: string, key: string) =>
  ops.modules.find((m) => m.key === group)?.lines.find((l) => l.key === key);

/**
 * One answer per service, read from `opsStatus`'s own shape: email out is the email channel, the AI
 * is its providers as one (the worst), payments is the Stripe events line and email in is Reach's
 * line on that same answer. A line Status doesn't give is Unknown, never Healthy.
 */
export function statesOf(ops: OpsStatus): Record<Kind, StatusState> {
  return {
    'email-out': ops.channels.find((c) => c.channel === 'email')?.state ?? 'unknown',
    'email-in': lineOf(ops, REACH, EMAIL_IN)?.state ?? 'unknown',
    payments: lineOf(ops, 'payments', STRIPE_EVENTS)?.state ?? 'unknown',
    ai: ops.ai.length > 0 ? worstOf(ops.ai.map((a) => a.state)) : 'off',
  };
}

/**
 * What Status heard in its 15 minutes, from its own counts (CONSOLE-11): email out is the email
 * channel's messages, the AI its providers' calls added up. Payments has no counts, and mail in is
 * Reach's own hook (`heard` in email-in-status). None while nothing was heard.
 */
export function heardOf(kind: Kind, ops: OpsStatus): Heard | undefined {
  const counts =
    kind === 'email-out'
      ? ops.channels
          .filter((c) => c.channel === 'email')
          .map((c) => ({ total: c.messages, failed: c.failed }))
      : kind === 'ai'
        ? ops.ai.map((a) => ({ total: a.calls, failed: a.failed }))
        : [];
  const total = counts.reduce((n, c) => n + c.total, 0);
  return total > 0 ? { total, failed: counts.reduce((n, c) => n + c.failed, 0) } : undefined;
}

/** Mail in's 15 minutes as the hook heard them, with when it last heard; none while quiet. */
export function mailInHeard(h: { received: number; refused: number; last: string | null }) {
  const total = h.received + h.refused;
  return total > 0
    ? { heard: { total, failed: h.refused, ...(h.last ? { at: h.last } : {}) } }
    : {};
}

/** The mail service in use, as BuffCore's environment names it, and whether it is real. */
export function mailOutOf(mode: string, say: Say): InUse {
  if (mode === 'none') return {};
  const name = NAMES[mode];
  return name
    ? { provider: name, mode: 'live' }
    : // A test outbox or files are what runs while no service is on.
      { provider: say('reach.providers.simulator'), mode: 'test' };
}

/** Where mail comes in, by the inbound service's `source`; none while the service is off. */
export function mailInOf(source: string | undefined, say: Say): InUse {
  if (source === undefined) return {};
  return { provider: source === 'ses' ? NAMES.ses : say('reach.providers.post'), mode: 'live' };
}

/** The AI in use: the recorded answers a test and development read, or BuffCore's providers. */
export function aiOf(fixture: boolean, ops: OpsStatus, say: Say): InUse {
  if (fixture) return { provider: say('reach.providers.recorded'), mode: 'test' };
  return ops.ai.length > 0
    ? { provider: ops.ai.map((a) => NAMES[a.provider] ?? a.provider).join(', '), mode: 'live' }
    : {};
}

/** Stripe, and the mode Status gives as its line's value: its own words, so they are compared, not read. */
export function paymentsOf(ops: OpsStatus, say: Say): InUse {
  const line = lineOf(ops, 'payments', STRIPE_EVENTS);
  if (!line || line.state === 'off') return {};
  const mode = (['test', 'live'] as const).find(
    (m) => line.value === say(`payments.status.mode.${m}`),
  );
  return { provider: 'Stripe', ...(mode ? { mode } : {}) };
}

/** The latest of some times, as `lastSuccess`; none, and there is no field. */
export function lastWorked(times: readonly (string | Date | null | undefined)[]) {
  const [latest] = times
    .flatMap((at) => (at ? [new Date(at).getTime()] : []))
    .sort((a, b) => b - a);
  return latest === undefined ? {} : { lastSuccess: new Date(latest).toISOString() };
}

/** When the last AI call that worked was made: calls that timed out or failed don't count. */
async function lastAiCall(ctx: Ctx) {
  const [row] = await ctx.em.execute<{ at: Date | string | null }[]>(
    `select max(c.at) as at from ${AI_SQL.calls} c where c.status not in ('error', 'timeout')`,
  );
  return row?.at;
}

/**
 * The panel's rows (C-131), in one order: each service's state from `opsStatus`, asked once, and
 * what Reach adds (the service in use, test or live, when it last worked). Status's word is kept as
 * it gives it. What runs while no service is on (a simulator, recorded answers) is still named; a
 * service with nothing in use is only its state, with no times. It sends nothing and holds no key.
 */
export async function providerRows(ctx: Ctx) {
  const ops = await opsStatus(ctx);
  const states = statesOf(ops);
  const say: Say = (key) => ctx.t(key);
  const [mode, inbound, activity, aiAt, hook] = await Promise.all([
    emailMode(ctx),
    serviceConfig(ctx, 'inbound', ['source']),
    activityOf(ctx),
    lastAiCall(ctx),
    heardIn(ctx),
  ]);
  const counts = (kind: Kind) => {
    const h = heardOf(kind, ops);
    return h ? { heard: h } : {};
  };
  const seen = [...activity.values()];
  const facts: Record<Kind, Omit<Row, 'kind' | 'status'>> = {
    'email-out': {
      ...mailOutOf(mode, say),
      ...lastWorked(seen.map((a) => a.lastSent)),
      ...counts('email-out'),
    },
    'email-in': {
      ...mailInOf(inbound ? String(inbound.source) : undefined, say),
      ...lastWorked(seen.map((a) => a.lastReceived)),
      ...(inbound ? mailInHeard(hook) : {}),
    },
    payments: {
      ...paymentsOf(ops, say),
      ...lastWorked([lineOf(ops, 'payments', STRIPE_EVENTS)?.lastSeenAt]),
    },
    ai: {
      ...aiOf(ctx.app.env.APE_AI_MODE === 'fixture', ops, say),
      ...lastWorked([aiAt]),
      ...counts('ai'),
    },
  };
  const rows = PROVIDER_KINDS.map(
    (kind): Row =>
      states[kind] === 'off' && !facts[kind].provider
        ? { kind, status: 'off' }
        : { kind, status: states[kind], ...facts[kind] },
  );
  return { rows, checkedAt: ops.checkedAt, mail: hostMail(ctx) };
}
