import { defineExtension } from '@buffcore/server';
import { checkCheckout, createCheckout, listFailedCheckouts } from './contract.ts';
import { CheckoutEntity } from './entity.ts';
import en from './locales/en.ts';
import es from './locales/es.json' with { type: 'json' };
import migrations from './migrations/index.ts';
import { privacy } from './privacy.ts';
import { routes } from './routes.ts';

/** The key an offer is asked for by: `<this extension>.<route name>`. */
const offer = (route: { name: string }) => `topup.${route.name}`;

/**
 * Adding money to a balance: a checkout (an amount and what it is for), the page to pay on, and its
 * result (open, paid or failed). It knows nothing of any product: the package that asks credits what
 * was paid, once. Its one provider is a simulator for development and tests, so nothing leaves the
 * process and it calls no host. Real money (C-094) is taken by BuffCore's `@buffcore/payments`, which
 * declares Stripe's host and its place; this key was `payments` until that package needed it.
 */
export default defineExtension({
  key: 'topup',
  description:
    "Add money to a balance on a payment page and say how it went: a checkout for an amount and what it is for, the address of the page to pay on, and its result (open, paid or failed). It is the simulator for development and tests, which calls no one and moves no money; where there is no simulator, opening a payment answers unavailable. Real money in Stripe's test mode is BuffCore's payments extension, which sits beside it under its own key. Who may do what (C-125): adding money is the Owner's alone. topup.create_checkout, topup.check_checkout and topup.simulate_checkout each need the action of that key, which only the Owner holds; a Teammate or a Watcher is answered 403 forbidden naming the action. For Reach's staff (C-129), topup.list_failed_checkouts (the Owner role, never a workspace member; it only reads) lists the payments that failed across workspaces, newest first.",
  requires: { buffcore: '0.8.16' },
  reads: [],
  hosts: [],
  // What other packages may ask for by key; the simulator's route is for development and is not offered.
  offers: [createCheckout, checkCheckout, listFailedCheckouts].map(offer),
  entities: [CheckoutEntity],
  migrations,
  routes,
  contributes: [...privacy],
  catalog: { en, es },
});
