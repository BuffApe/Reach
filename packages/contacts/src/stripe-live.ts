import { type Ctx, outbound } from '@buffcore/server';
import type { StripeAccount, StripeCustomer, StripeProvider, StripeSettings } from './stripe.ts';
import { monthlyRevenue } from './stripe-revenue.ts';
import { IMPORT_MAX_ROWS } from './vocabulary.ts';

const CONNECT = 'https://connect.stripe.com';
const API = 'https://api.stripe.com';
/** The API version her customers are read with, pinned so the answer's shape does not move. */
const VERSION = '2025-03-31.basil';
const PAGE = 100;
const WAIT_MS = 10_000;

type Json = Record<string, unknown>;

const text = (value: unknown): string | null => (typeof value === 'string' ? value : null);
const object = (value: unknown): Json =>
  value && typeof value === 'object' ? (value as Json) : {};

/** One call to Stripe through `outbound(ctx)`, which refuses any host the grant does not hold. Nothing here logs a header or a body. */
async function call(
  ctx: Ctx,
  request: { method?: 'GET' | 'POST'; url: string; key: string; form?: Record<string, string> },
) {
  try {
    const answer = await outbound(ctx).request({
      method: request.method ?? 'GET',
      url: request.url,
      headers: {
        authorization: `Bearer ${request.key}`,
        'stripe-version': VERSION,
        ...(request.form ? { 'content-type': 'application/x-www-form-urlencoded' } : {}),
      },
      ...(request.form ? { body: new URLSearchParams(request.form).toString() } : {}),
      timeoutMs: WAIT_MS,
      redirect: 'error',
      ...(request.method === 'POST' ? {} : { retries: 2 }),
    });
    return { status: answer.status, body: object(safeJson(() => answer.json())) };
  } catch {
    return null;
  }
}

function safeJson(read: () => unknown): unknown {
  try {
    return read();
  } catch {
    return null;
  }
}

/** Her account's name as Stripe's own dashboard shows it, read with the token she just gave. */
async function nameOf(ctx: Ctx, token: string, fallback: string) {
  const got = await call(ctx, { url: `${API}/v1/account`, key: token });
  if (got?.status !== 200) return fallback;
  const dashboard = object(object(got.body.settings).dashboard);
  return text(dashboard.display_name) || text(object(got.body.business_profile).name) || fallback;
}

/**
 * Stripe Connect, read only (C-110): she signs in on Stripe's own page and picks her account, and
 * Reach holds only the token that reads its customers. Reach's own client id and secret are the
 * product's settings, never written in code. A live-mode account is refused anywhere but production.
 */
export const liveProvider = (keys: StripeSettings): StripeProvider => ({
  kind: 'stripe',

  authorizeUrl: (_ctx, { state, returnUrl }) => {
    const page = new URL('/oauth/authorize', CONNECT);
    page.search = new URLSearchParams({
      response_type: 'code',
      client_id: keys.clientId,
      scope: 'read_only',
      state,
      redirect_uri: returnUrl,
    }).toString();
    return page.href;
  },

  async exchange(ctx, code): Promise<StripeAccount | null> {
    const got = await call(ctx, {
      method: 'POST',
      url: `${CONNECT}/oauth/token`,
      key: keys.secret,
      form: { grant_type: 'authorization_code', code },
    });
    const token = text(got?.body.access_token);
    const id = text(got?.body.stripe_user_id);
    if (got?.status !== 200 || !token || !id) return null;
    if (got.body.livemode === true && ctx.app.env.APE_ENV !== 'production') {
      // Never read real customers anywhere but production: give the access back at once.
      await this.revoke(ctx, { id, token });
      return null;
    }
    return { id, token, name: await nameOf(ctx, token, id) };
  },

  numbers: (ctx, token, month) => monthlyRevenue(ctx, token, month, call),

  async customers(ctx, token): Promise<StripeCustomer[] | null> {
    const found: StripeCustomer[] = [];
    let after = '';
    while (found.length <= IMPORT_MAX_ROWS) {
      const page = new URL('/v1/customers', API);
      page.searchParams.set('limit', String(PAGE));
      if (after) page.searchParams.set('starting_after', after);
      const got = await call(ctx, { url: page.href, key: token });
      const rows = got?.status === 200 ? got.body.data : null;
      if (!Array.isArray(rows)) return null;
      for (const row of rows.map(object)) {
        const id = text(row.id);
        if (id) found.push({ id, name: text(row.name) ?? '', email: text(row.email) });
        after = id ?? after;
      }
      if (got?.body.has_more !== true || rows.length === 0) return found;
    }
    return found;
  },

  // Only a GET on Stripe's own API, with her read-only token.
  read: (ctx, token, path) =>
    path.startsWith('/v1/')
      ? call(ctx, { url: `${API}${path}`, key: token })
      : Promise.resolve(null),

  async revoke(ctx, account) {
    const got = await call(ctx, {
      method: 'POST',
      url: `${CONNECT}/oauth/deauthorize`,
      key: keys.secret,
      form: { client_id: keys.clientId, stripe_user_id: account.id },
    });
    // Stripe says the application is not connected when the access was already taken away there.
    return got?.status === 200 || (got?.status === 401 && got.body.error === 'invalid_client');
  },
});
