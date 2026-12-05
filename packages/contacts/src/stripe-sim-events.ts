import type { StripeAnswer } from './stripe.ts';

/**
 * What the simulator's account says happened (C-136): test-mode events only, made up, never real. Iris
 * pays for Pro through Checkout, so Stripe sends both `checkout.session.completed` and `invoice.paid` for
 * one invoice (one payment, one `order_paid`); Dana's trial ends; Lena's subscription ends. Each happened
 * the moment it is read, so a newly connected account reads them once, and their IDs keep them once.
 */
export const SIM_PAYER = { name: 'Iris Novak', email: 'iris.novak@example.com' };

const PRO = { nickname: 'Pro', product: 'prod_test_sim_pro' };
const customers: Record<string, { email: string; name: string }> = {
  cus_test_sim_iris: SIM_PAYER,
  cus_test_sim_dana: { name: 'Dana Kim', email: 'dana.kim@example.com' },
  cus_test_sim_lena: { name: 'Lena Haugen', email: 'lena.haugen@example.com' },
};

function simEvents(created: number) {
  const at = (n: number) => created - 3 + n;
  return [
    {
      id: 'evt_test_sim_04',
      type: 'customer.subscription.deleted',
      created: at(3),
      data: {
        object: {
          id: 'sub_test_sim_lena',
          customer: 'cus_test_sim_lena',
          items: { data: [{ price: PRO }] },
        },
      },
    },
    {
      id: 'evt_test_sim_03',
      type: 'customer.subscription.updated',
      created: at(2),
      data: {
        object: {
          id: 'sub_test_sim_dana',
          status: 'active',
          customer: 'cus_test_sim_dana',
          items: { data: [{ price: { nickname: null, product: PRO.product } }] },
        },
        previous_attributes: { status: 'trialing' },
      },
    },
    {
      id: 'evt_test_sim_02',
      type: 'checkout.session.completed',
      created: at(1),
      data: {
        object: {
          id: 'cs_test_sim_pro',
          mode: 'subscription',
          payment_status: 'paid',
          amount_total: 2400,
          currency: 'usd',
          customer: 'cus_test_sim_iris',
          customer_details: SIM_PAYER,
          invoice: 'in_test_sim_pro',
          payment_intent: null,
        },
      },
    },
    {
      id: 'evt_test_sim_01',
      type: 'invoice.paid',
      created: at(0),
      data: {
        object: {
          id: 'in_test_sim_pro',
          amount_paid: 2400,
          currency: 'usd',
          customer: 'cus_test_sim_iris',
          customer_email: SIM_PAYER.email,
          customer_name: SIM_PAYER.name,
          payment_intent: 'pi_test_sim_pro',
          lines: { data: [{ price: PRO }] },
        },
      },
    },
  ];
}

/**
 * One page of a list as Stripe pages it (C-143): `list` is newest first; `starting_after` turns to the
 * older ones after an ID, `ending_before` to the newer ones just before it, `limit` at a time, and
 * `has_more` says whether more lie that way.
 */
export function listPage(list: readonly { id: string }[], url: URL): StripeAnswer {
  const limit = Number(url.searchParams.get('limit') ?? 10);
  const before = url.searchParams.get('ending_before');
  const after = url.searchParams.get('starting_after');
  const at = (id: string) => list.findIndex((one) => one.id === id);
  if ((before && at(before) < 0) || (after && at(after) < 0)) {
    return {
      status: 400,
      body: { error: { type: 'invalid_request_error', code: 'resource_missing' } },
    };
  }
  const [from, to] = before
    ? [Math.max(0, at(before) - limit), at(before)]
    : [after ? at(after) + 1 : 0, (after ? at(after) + 1 : 0) + limit];
  const more = before ? from > 0 : to < list.length;
  return { status: 200, body: { data: list.slice(from, to), has_more: more } };
}

/** The simulator's answer to a read of her account: its events, newest first, a customer, a product. */
export function simRead(path: string): StripeAnswer {
  const url = new URL(path, 'https://sim.invalid');
  const id = url.pathname.split('/').pop() ?? '';
  if (url.pathname === '/v1/events') return listPage(simEvents(Math.floor(Date.now() / 1000)), url);
  if (url.pathname.startsWith('/v1/customers/') && customers[id]) {
    return { status: 200, body: { id, ...customers[id] } };
  }
  if (url.pathname === `/v1/products/${PRO.product}`) {
    return { status: 200, body: { id: PRO.product, name: 'Lumen Pro' } };
  }
  if (url.pathname.endsWith('/line_items')) {
    return { status: 200, body: { data: [{ price: PRO }], has_more: false } };
  }
  return { status: 404, body: { error: { type: 'invalid_request_error' } } };
}
