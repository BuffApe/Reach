import { member } from '@buffcore/modules/testing';

/** What a test product grants contacts: the Stripe hosts and the one place her customers come from (C-110). */
export const STRIPE_GRANT = {
  package: 'contacts-extension',
  reads: ['contact'],
  hosts: ['connect.stripe.com', 'api.stripe.com'],
  places: ['api.stripe.com'],
};

/** The workspace the seeded member signs in to. */
export const ACCOUNT = member.accountIds?.[0] as string;

type Answer = { statusCode: number; body: string; json(): unknown };
type Call = (
  method: 'GET' | 'POST',
  url: string,
  who?: object,
  payload?: object,
) => Promise<Answer>;

/**
 * She connects the way the screens do: asks for Stripe's page, goes there (the simulator's page is the
 * way back, with its code and the state Reach sent), and comes back with what it carries.
 */
export async function link(call: Call, base: string, who: object = member) {
  const begun = (await call('POST', `${base}/stripe/begin`, who, {})).json() as { url?: string };
  const page = new URL(begun.url as string);
  const back = await call('POST', `${base}/stripe/return`, who, {
    code: page.searchParams.get('code'),
    state: page.searchParams.get('state'),
  });
  return back.json() as {
    status: 'connected' | 'declined' | 'failed';
    connection: { account: string; connectedAt: string; readAt: string | null } | null;
  };
}
