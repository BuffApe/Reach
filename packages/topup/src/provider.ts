import type { Ctx } from '@buffcore/server';
import { simulator } from './simulator.ts';
import type { ProviderKind, Status } from './vocabulary.ts';

/** What a provider is asked to open: a checkout for an amount, and where it sends the person back. */
export interface Session {
  /** Our id for it; the provider keeps it and a retried start answers the same session. */
  id: string;
  amountCents: number;
  /** What the provider's page calls what is being bought. */
  name: string;
  returnUrl: string;
  cancelUrl: string;
}

/** What every provider implements; a new one is a new adapter behind the same two calls. */
export interface Provider {
  kind: ProviderKind;
  /** Open a checkout: the provider's own id for it and the page to pay on, or null when it refused. */
  start(ctx: Ctx, session: Session): Promise<{ providerId: string; url: string } | null>;
  /** How a checkout stands now, by the provider's own id. Anything unclear is still open. */
  result(ctx: Ctx, providerId: string): Promise<Status>;
}

/** The environments that may pay with the simulator: never one a customer reaches. */
const SIMULATED = ['development', 'test'];

/** The provider for a kind, here: the simulator in development and tests, and none elsewhere. */
export function providerOf(ctx: Ctx, kind: ProviderKind): Provider | null {
  return kind === 'simulator' && SIMULATED.includes(ctx.app.env.APE_ENV) ? simulator : null;
}

/**
 * Who takes a new payment: the simulator in development and tests, and no one anywhere a customer
 * reaches, so adding money is off there until a real provider is added (it calls out, so it declares
 * its host and its place in the extension's grant, which a person approves).
 */
export const activeProvider = (ctx: Ctx): Provider | null => providerOf(ctx, 'simulator');
