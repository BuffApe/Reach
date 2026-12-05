/**
 * What starts a flow (C-136), as the recipe and its first step's sheet say it: each start in plain
 * words with where it comes from, her list and waitlist, Stripe (said not connected, with the way
 * to connect it, while it isn't) and her product's events. No view is imported here, so the scenes
 * read the same props as the prototype's app.
 */
import type { FlowStartGroup, FlowStartSetting } from '../apps/app/src/screens/FlowView.tsx';
import type { FlowRec, Source, StepRec } from './data/flow-types.ts';
import {
  productStarts,
  READ_EVERY,
  STARTS,
  type StartRec,
  startById,
  startOfSource,
} from './data/start-flows.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

/** Stripe's payments reach Reach: connected, and the connection can read them. */
export const stripeOn = (page: Page) =>
  page.stripe.status === 'connected' && !page.stripe.unreadable;

/** A start's key in the words: `order_paid` for Stripe's, `list` and `waitlist_joined` as they are. */
const keyOf = (s: StartRec) => s.id.replace(/^stripe:/, '');

/** A property in words, as a variable says it: `order_total` reads "order total". */
export const inWords = (name: string) => name.replaceAll('_', ' ');

/** Its plain words, as the picker says it: "When Stripe says they paid". */
export const startLabel = (s: StartRec, c: Common) =>
  s.from === 'product'
    ? c.t('app.starts.product', { event: s.event ?? '' })
    : c.t(`app.starts.${keyOf(s)}`);

/** Its title in the recipe, after "When": "Stripe says they paid". */
const stepTitle = (s: StartRec, c: Common) =>
  s.from === 'product'
    ? c.t('app.starts.step.product', { event: s.event ?? '' })
    : c.t(`app.starts.step.${keyOf(s)}`);

/** Where it comes from, under the title in the recipe. */
const stepFrom = (s: StartRec, c: Common) => c.t(`app.starts.from.${s.from}`, { n: READ_EVERY });

/**
 * Its second line in the picker: where it comes from, in words. Reach's and Stripe's own keys stay
 * out of it; her product's events are named in their row, since they are her product's words.
 */
function subOf(s: StartRec, page: Page, c: Common): string {
  if (s.from === 'stripe') {
    if (stripeOn(page)) return c.t('app.starts.sub.stripe', { n: READ_EVERY });
    return c.t(page.stripe.unreadable ? 'app.starts.sub.unreadable' : 'app.starts.sub.stripeOff');
  }
  return c.t(`app.starts.sub.${s.from}`);
}

/** One group of starts, each its plain words over its second line. */
const group = (
  id: string,
  list: readonly StartRec[],
  page: Page,
  c: Common,
  connect?: FlowStartGroup['connect'],
): FlowStartGroup => ({
  id,
  label: c.t(`app.starts.group.${id}`),
  options: list.map((s) => ({ id: s.id, label: startLabel(s, c), sub: subOf(s, page, c) })),
  ...(connect ? { connect } : {}),
});

/** What the chosen start brings to the flow's emails, in one line; nothing for one that brings none. */
function bringsOf(id: string, c: Common): string | undefined {
  const names = (startById(id)?.brings ?? []).map(inWords);
  if (names.length === 0) return undefined;
  const list = new Intl.ListFormat(c.locale, { style: 'long', type: 'conjunction' }).format(names);
  return c.t('app.starts.brings', { names: list });
}

/** The start a step has: hers once she picked one, else what its flow's source says. */
export const startOfStep = (s: StepRec, source?: Source): string =>
  s.start ?? (source ? startOfSource(source) : '');

/** The first step's sheet: her list and waitlist, Stripe, her product; the one chosen in ink. */
export function startSetting(
  s: StepRec,
  page: Page,
  c: Common,
  dispatch: Dispatch,
  source?: Source,
): FlowStartSetting {
  const selected = startOfStep(s, source);
  const reach = STARTS.filter((x) => x.from === 'people' || x.from === 'waitlist');
  const stripe = STARTS.filter((x) => x.from === 'stripe');
  const own = source?.kind === 'event' ? source.event : undefined;
  const connect = stripeOn(page)
    ? undefined
    : {
        label: c.t(page.stripe.unreadable ? 'app.stripe.pay.reconnect' : 'app.stripe.connect'),
        onPress: c.go('stripe'),
      };
  return {
    groups: [
      group('reach', reach, page, c),
      group('stripe', stripe, page, c, connect),
      group('product', productStarts(own), page, c),
    ],
    selected,
    onSelect: (start) => dispatch({ type: 'flows-start', step: s.id, start }),
    brings: bringsOf(selected, c),
  };
}

/**
 * A when step in the recipe (C-136): her picked start's title and where it comes from, and the
 * start picker in its sheet. A step with no pick keeps the words it had.
 */
export function startRow(s: StepRec, page: Page, c: Common, dispatch: Dispatch, source?: Source) {
  if (s.kind !== 'when') return {};
  const picked = s.start ? startById(s.start) : undefined;
  return {
    ...(picked ? { title: stepTitle(picked, c), detail: stepFrom(picked, c) } : {}),
    start: startSetting(s, page, c, dispatch, source),
  };
}

/** A flow's start now, by id: its first step's pick, else its source's. */
export const flowStart = (f: FlowRec): string => {
  const when = f.steps.find((x) => x.kind === 'when');
  return when?.start ?? startOfSource(f.source);
};

/** Stripe isn't connected (or can't read payments) for a flow it starts: said with the way back. */
export function notConnectedOf(f: FlowRec, page: Page, c: Common) {
  if (f.source.kind !== 'stripe') return undefined;
  const refused = page.stripe.status === 'connected' && page.stripe.unreadable;
  return {
    title: c.t(refused ? 'app.stripe.pay.unreadable.title' : 'app.starts.off.title'),
    body: c.t('app.starts.off.body'),
    action: c.t(refused ? 'app.stripe.pay.reconnect' : 'app.stripe.connect'),
  };
}
