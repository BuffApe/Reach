import type { StripeCustomer, StripeProvider } from './stripe.ts';
import { simRead } from './stripe-sim-events.ts';

/**
 * The customers the simulator serves: made up, never real. Two have no email, two are new to the list
 * the other contacts tests build, and the rest are people a spreadsheet already brought in.
 */
export const FAKE_CUSTOMERS: readonly StripeCustomer[] = [
  { id: 'cus_fake_01', name: 'Marcus Bell', email: 'marcus.bell@example.com' },
  { id: 'cus_fake_02', name: 'Priya Nair', email: 'Priya.Nair@example.com' },
  { id: 'cus_fake_03', name: 'Hana Okafor', email: 'hana.okafor@example.com' },
  { id: 'cus_fake_04', name: 'Lena Haugen', email: 'lena.haugen@example.com' },
  { id: 'cus_fake_05', name: 'Dana Kim', email: 'dana.kim@example.com' },
  { id: 'cus_fake_06', name: 'Jamal Reid', email: 'jamal.reid@example.com' },
  { id: 'cus_fake_07', name: 'Kai Ventures LLC', email: null },
  { id: 'cus_fake_08', name: 'R. Osei', email: null },
];

/** The code the simulated page sends her back with: any other code is one Stripe would refuse. */
export const SIM_CODE = 'sim_code';

/** The account the simulator connects: made up, with a token that opens nothing. */
export const SIM_ACCOUNT = { id: 'acct_sim_lumen', name: 'Lumen Notes', token: 'sim-token' };

/**
 * The provider with no one behind it: development and tests use it and nothing leaves the process.
 * Its "page" is the address she is sent back to, with a code that works, so the way back runs end to
 * end, and a token other than its own reads nothing.
 */
export const simulator: StripeProvider = {
  kind: 'simulator',
  authorizeUrl: (_ctx, { state, returnUrl }) => {
    const back = new URL(returnUrl);
    back.searchParams.set('code', SIM_CODE);
    back.searchParams.set('state', state);
    return back.href;
  },
  exchange: async (_ctx, code) => (code === SIM_CODE ? { ...SIM_ACCOUNT } : null),
  customers: async (_ctx, token) =>
    token === SIM_ACCOUNT.token ? FAKE_CUSTOMERS.map((customer) => ({ ...customer })) : null,
  numbers: async (_ctx, token, month) => {
    if (token !== SIM_ACCOUNT.token) return null;
    if (month === '2026-10') return { paying: 35, revenueCents: 105000 };
    const growth = Number(month.slice(-2));
    return { paying: 30 + growth, revenueCents: 90000 + growth * 3000 };
  },
  revoke: async () => true,
  read: async (_ctx, token, path) => (token === SIM_ACCOUNT.token ? simRead(path) : null),
};
