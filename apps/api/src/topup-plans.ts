import { TOPUP_LINE_TYPE, TOPUP_PLANS } from 'reach-extension';

/**
 * The one-off plans BuffCore's `payments` sells for adding money (C-094): one for each amount the app
 * offers ($10, $20, $50, $100), by the lookup key of its Stripe price, so the same setting works in
 * Stripe's test mode and live. Each is a `topup` line when it is paid, which is what the balance
 * credits from; a line of any other kind adds no money.
 */
const KEYS = Object.values(TOPUP_PLANS);
const nameOf = (key: string) => `app.topup.plan.${key}`;

export const topupPayments = {
  plans: Object.fromEntries(KEYS.map((key) => [key, { name: nameOf(key) }])),
  lineTypes: Object.fromEntries(KEYS.map((key) => [key, TOPUP_LINE_TYPE])),
};

/** What Stripe's page calls each plan, as its price's name: the plans' own words, in both languages. */
export const topupCatalog = {
  en: {
    'app.topup.plan.topup-10': 'Add $10 to your balance',
    'app.topup.plan.topup-20': 'Add $20 to your balance',
    'app.topup.plan.topup-50': 'Add $50 to your balance',
    'app.topup.plan.topup-100': 'Add $100 to your balance',
  },
  es: {
    'app.topup.plan.topup-10': 'Agregar $10 a tu saldo',
    'app.topup.plan.topup-20': 'Agregar $20 a tu saldo',
    'app.topup.plan.topup-50': 'Agregar $50 a tu saldo',
    'app.topup.plan.topup-100': 'Agregar $100 a tu saldo',
  },
};
