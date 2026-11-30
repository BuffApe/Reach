// Her real Stripe account (C-110): before she leaves for Stripe, on her way, back with her
// customers found, declined, Stripe not answering, connected days later, and disconnected with her
// people kept. Phone, then the connect and connected pages at a tablet and a computer. Sample text,
// in English; every count is the list's own (`data/reviews.ts`).
import { whenShort } from '../apps/app/src/screens/inbox-words.ts';
import { NOW } from './data/ledger.ts';
import { workspace } from './data/maya.ts';
import { stripeReview } from './data/reviews.ts';
import { stripeAccount } from './data/stripe.ts';
import { one, type Scene, tap, withStates } from './scene-kit.ts';

type Frame = 'tablet' | 'desktop';

const n = (x: number) => x.toLocaleString('en-US');

const stripe = {
  account: stripeAccount.name,
  customers: n(stripeReview.rows),
  // Short, as the inbox says a time (START-23): this year's without the year.
  readAt: whenShort('en', stripeAccount.readAt, Date.parse(NOW), workspace.timeZone),
  kept: stripeReview.people,
  onConnect: tap,
  onReview: tap,
  onRead: tap,
  onDisconnect: tap,
};

const framed = (scene: Scene, frame: Frame): Scene =>
  ({ ...scene, key: `${scene.key}-${frame}`, title: `${scene.title} · ${frame}`, frame }) as Scene;

const connect = one('stripe-connect', 'Stripe · connect', 'StripeView', {
  ...stripe,
  status: 'connect',
});
const connected = one('stripe-connected', 'Stripe · connected, days later', 'StripeView', {
  ...stripe,
  status: 'connected',
});

const phone: Scene[] = [
  connect,
  one('stripe-opening', 'Stripe · opening Stripe’s own page', 'StripeView', {
    ...stripe,
    status: 'opening',
  }),
  ...withStates('stripe-import', 'Stripe · back, the customers found', 'StripeView', {
    ...stripe,
    status: 'found',
  }),
  one('stripe-declined', 'Stripe · she said no on Stripe’s page', 'StripeView', {
    ...stripe,
    status: 'declined',
  }),
  one('stripe-failed', 'Stripe · Stripe didn’t answer', 'StripeView', {
    ...stripe,
    status: 'failed',
  }),
  connected,
  one('stripe-disconnected', 'Stripe · disconnected, her people kept', 'StripeView', {
    ...stripe,
    status: 'disconnected',
  }),
  one('import-source-stripe', 'Bring in people · Stripe connected', 'ImportSourceView', {
    onSource: tap,
    stripe: stripeAccount.name,
  }),
];

const wide: Scene[] = (['tablet', 'desktop'] as const).flatMap((f) => [
  framed(connect, f),
  framed(connected, f),
]);

export const stripeScenes: Scene[] = [...phone, ...wide];

export const stripeFlows = [
  {
    key: 'stripe-account',
    title: 'Her real Stripe account',
    steps: [
      { scene: 'stripe-connect', caption: 'What Reach reads, and what it never touches.' },
      { scene: 'stripe-opening', caption: 'She leaves for Stripe’s own page to sign in.' },
      { scene: 'stripe-import', caption: 'Back, connected to her account, with her customers.' },
      { scene: 'stripe-connected', caption: 'Days later: when it last read, Read again.' },
      {
        scene: 'stripe-disconnected',
        caption: 'Disconnected: nothing more is read; her people stay.',
      },
      { scene: 'stripe-declined', caption: 'She said no on Stripe’s page: nothing was read.' },
      { scene: 'stripe-failed', caption: 'Stripe didn’t answer: try again.' },
    ],
  },
];
