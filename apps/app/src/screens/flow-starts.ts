/**
 * What starts a flow (C-136), as its first step says it and its sheet picks it: her waitlist (and by
 * hand), Stripe (said not connected, with the way to connect it, while it isn't) and her product's
 * events, each in plain words over where it comes from. Plain functions, so the screens and their tests
 * agree. A start is kept as `recipe-page`'s `startOf` says it: `waitlist:waitlist_joined`,
 * `stripe:order_paid`, an event of her product's by name, or `manual`.
 */
import type { T } from '@buffcore/i18n';
import { startOf, type Trigger } from 'flows-extension/recipe-page';
import type { FlowStartGroup, FlowStartSetting } from './FlowView.tsx';
import { PAYMENTS_EVERY_MINUTES } from './payments-every.ts';

/** Whether Stripe's payments reach Reach: connected and readable, connected but refused, or not connected. */
export type StripeState = 'on' | 'unreadable' | 'off';

/** What the screen knows to offer the starts: Stripe's state, the way to connect it, her product's events. */
export interface StartsInput {
  stripe: StripeState;
  onConnectStripe: () => void;
  /** Her product's events a flow may start from, by name, newest first. */
  events: readonly string[];
}

const WAITLIST = 'waitlist:waitlist_joined';
const STRIPE = ['stripe:order_paid', 'stripe:trial_ended', 'stripe:subscription_ended'] as const;

/** What each start brings to the flow's emails, by name. */
const BRINGS: Readonly<Record<string, readonly string[]>> = {
  [WAITLIST]: ['position', 'waitlist', 'referred_by'],
  'stripe:order_paid': ['plan', 'order_total'],
  'stripe:trial_ended': ['plan'],
  'stripe:subscription_ended': ['plan'],
};

/** Where a start comes from: her waitlist, Stripe, by hand, or her product. */
const fromOf = (id: string) =>
  id.startsWith('waitlist:')
    ? 'waitlist'
    : id.startsWith('stripe:')
      ? 'stripe'
      : id === 'manual'
        ? 'manual'
        : 'product';

/** A start's key in the words: `order_paid` for Stripe's, `waitlist_joined` for the waitlist's. */
const keyOf = (id: string) => id.slice(id.indexOf(':') + 1);

/** Its plain words in the picker: "When Stripe says they paid". */
function labelOf(t: T, id: string): string {
  const from = fromOf(id);
  if (from === 'manual') return t('app.flows.row.when.manual');
  if (from === 'product') return t('app.starts.product', { event: id });
  return t(`app.starts.${keyOf(id)}`);
}

/** Its second line in the picker: where it comes from, in words; Stripe's says whether it can. */
function subOf(t: T, id: string, stripe: StripeState): string | undefined {
  const from = fromOf(id);
  if (from === 'manual') return undefined;
  if (from !== 'stripe') return t(`app.starts.sub.${from}`);
  if (stripe === 'on') return t('app.starts.sub.stripe', { n: PAYMENTS_EVERY_MINUTES });
  return t(stripe === 'unreadable' ? 'app.starts.sub.unreadable' : 'app.starts.sub.stripeOff');
}

/** A start picked in her recipe, as its first row says it: its title, and where it comes from. */
export function startRowWords(t: T, trigger: Trigger): { title: string; detail: string } | null {
  if (trigger.kind !== 'event') return null;
  const id = startOf(trigger);
  const from = fromOf(id);
  return {
    title:
      from === 'product'
        ? t('app.starts.step.product', { event: id })
        : t(`app.starts.step.${keyOf(id)}`),
    detail: t(`app.starts.from.${from}`, { n: PAYMENTS_EVERY_MINUTES }),
  };
}

/**
 * Where a flow's people come from when her waitlist or Stripe starts it: its words, whether it can, and
 * (Stripe not connected, or refused) what to do, with where that is. None for her product's or by hand.
 */
export function startSource(t: T, trigger: Trigger, stripe: StripeState) {
  if (trigger.kind !== 'event' || !trigger.from) return null;
  if (trigger.from === 'waitlist') {
    return { source: t('app.starts.source.waitlist'), connected: true };
  }
  const refused = stripe === 'unreadable';
  return {
    source: t('app.starts.from.stripe', { n: PAYMENTS_EVERY_MINUTES }),
    connected: stripe === 'on',
    notConnected: {
      title: t(refused ? 'app.stripe.pay.unreadable.title' : 'app.starts.off.title'),
      body: t('app.starts.off.body'),
      action: t(refused ? 'app.stripe.pay.reconnect' : 'app.stripe.connect'),
    },
    sourcePath: '/people/import/stripe',
  };
}

/** What the chosen start brings to the flow's emails, in one line; nothing for one that brings none. */
function bringsOf(t: T, locale: string, id: string): string | undefined {
  const names = (BRINGS[id] ?? []).map((name) => name.replaceAll('_', ' '));
  if (names.length === 0) return undefined;
  const list = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(names);
  return t('app.starts.brings', { names: list });
}

/** The first step's sheet: her waitlist and by hand, Stripe, her product; the one chosen in ink. */
export function startSetting(
  t: T,
  locale: string,
  trigger: Trigger,
  s: StartsInput,
  onSelect: (id: string) => void,
): FlowStartSetting {
  const selected = startOf(trigger);
  const own = trigger.kind === 'event' && !trigger.from ? [trigger.event] : [];
  const group = (id: string, ids: readonly string[], connect?: FlowStartGroup['connect']) => ({
    id,
    label: t(`app.starts.group.${id}`),
    options: ids.map((x) => {
      const sub = subOf(t, x, s.stripe);
      return { id: x, label: labelOf(t, x), ...(sub ? { sub } : {}) };
    }),
    ...(connect ? { connect } : {}),
  });
  const connect =
    s.stripe === 'on'
      ? undefined
      : {
          label: t(s.stripe === 'unreadable' ? 'app.stripe.pay.reconnect' : 'app.stripe.connect'),
          onPress: s.onConnectStripe,
        };
  const brings = bringsOf(t, locale, selected);
  return {
    groups: [
      group('reach', [WAITLIST, 'manual']),
      group('stripe', STRIPE, connect),
      group('product', [...new Set([...s.events, ...own])]),
    ],
    selected,
    onSelect,
    ...(brings ? { brings } : {}),
  };
}
