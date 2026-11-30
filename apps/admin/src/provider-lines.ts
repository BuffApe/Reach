import { WORST_FIRST } from '@buffcore/contracts/ops';
import { inboundLine, type MailState } from 'reach-extension/email-in-rule';

/**
 * One answer per service (C-131), as the prototype draws it. Email out, the AI and payments are
 * judged by BuffCore's own Status: email and the AI by the last 15 minutes of traffic, payments by
 * when the worker last read Stripe's events. Reach judges only what Status lacks, mail coming in,
 * and that once: `inboundLine` is the rule Reach's Status line runs (`reach-extension`), so the
 * scenes and the check never differ. The built console takes its rows, already judged, from
 * `reach.get_providers`, which reads `opsStatus`'s own answer (`statesOf` in the extension).
 */
export { inboundLine };

/** Status's states, and `off` for a service that isn't set up. */
export type LineStatus = MailState;

/**
 * As much of Status's answer as the prototype's scenes draw: `StatusViewData`'s shape (`traffic[]`,
 * module lines), which the prototype's `StatusView` takes. It is not `opsStatus`'s own shape
 * (`ai[]`, `channels[]`, each with `.state`): the route maps that one.
 */
export interface OpsReading {
  traffic: readonly {
    kind: 'ai' | 'email' | 'push';
    status: LineStatus;
    /** Status's own counts for its 15 minutes: messages or calls, and how many failed. */
    total?: number;
    failed?: number;
  }[];
  modules?: readonly {
    key: string;
    lines: readonly { key: string; status: LineStatus; lastSeenAt?: string | null }[];
  }[];
}

/**
 * What Status heard of a service in its 15 minutes (CONSOLE-11): how many messages, calls or mails
 * in, how many of them failed or were refused, and for mail in, when the hook last heard anything.
 * The banner's second line says it: "9 of 9 refused in 15 minutes · last heard 1 minute ago".
 */
export interface Heard {
  total: number;
  failed: number;
  at?: string;
}

/**
 * A service as Reach keeps it: in use, its mode, when it last worked, and for mail in, its last 15
 * minutes. No last failure: nothing ties an error group to a service until BuffCore tags one.
 */
export interface ProviderInput {
  kind: 'email-out' | 'email-in' | 'payments' | 'ai';
  /** Which service is in use, by its own name; none until it's set up. */
  provider?: string;
  mode?: 'test' | 'live';
  lastSuccess?: string;
  /** Email in only: mail that reached the inbound hook in the last 15 minutes, and how much failed. */
  inbound?: { total: number; failed: number };
}

/** The worst of several, by BuffCore's own order; none at all is `off`. */
const worst = (all: readonly LineStatus[]): LineStatus =>
  [...all].sort((a, b) => WORST_FIRST.indexOf(a) - WORST_FIRST.indexOf(b))[0] ?? 'off';

/** BuffCore's answer for a service it judges: the email channel, the AI providers, Stripe events. */
export function opsLine(kind: 'email-out' | 'ai' | 'payments', ops: OpsReading): LineStatus {
  if (kind === 'payments')
    return (
      ops.modules?.find((g) => g.key === 'payments')?.lines.find((l) => l.key === 'payments.events')
        ?.status ?? 'unknown'
    );
  const channel = kind === 'ai' ? 'ai' : 'email';
  return worst(ops.traffic.filter((t) => t.kind === channel).map((t) => t.status));
}

/** Status's counts for a service it judges by traffic, added up over its providers; none when quiet. */
function heardOf(kind: 'email-out' | 'ai' | 'payments', ops: OpsReading): Heard | undefined {
  const channel = kind === 'ai' ? 'ai' : kind === 'email-out' ? 'email' : undefined;
  const lines = ops.traffic.filter((t) => t.kind === channel);
  const total = lines.reduce((n, t) => n + (t.total ?? 0), 0);
  return total > 0 ? { total, failed: lines.reduce((n, t) => n + (t.failed ?? 0), 0) } : undefined;
}

/** Mail in's counts, as Reach's line on Status heard them, with when the hook last heard. */
function heardIn(inbound: ProviderInput['inbound'], ops: OpsReading): Heard | undefined {
  if (!inbound || inbound.total === 0) return undefined;
  const at = ops.modules
    ?.find((g) => g.key === 'reach')
    ?.lines.find((l) => l.key === 'reach.email-in')?.lastSeenAt;
  return { ...inbound, ...(at ? { at } : {}) };
}

/** The panel's rows: Reach's own facts, each with the one state Status gives its service and what it heard. */
export const rowsOf = (services: readonly ProviderInput[], ops: OpsReading) =>
  services.map(({ inbound, ...s }) => {
    const heard = s.kind === 'email-in' ? heardIn(inbound, ops) : heardOf(s.kind, ops);
    return {
      ...s,
      status: s.kind === 'email-in' ? inboundLine(s.provider, inbound) : opsLine(s.kind, ops),
      ...(heard ? { heard } : {}),
    };
  });
