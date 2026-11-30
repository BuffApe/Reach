// The money flows (C-129): staff see the money, give it back, and meet a refund that can't go,
// over the scenes in `scenes-console-money.ts`.
export const moneyFlows = [
  {
    key: 'staff-see-the-money',
    title: 'Staff see the money',
    steps: [
      {
        scene: 'console-money',
        caption: 'This month in New York’s days: what came in, what went back, what sends cost.',
      },
      {
        scene: 'console-money-week',
        caption: 'The last 7 days, newest first: a declined card says why.',
      },
      {
        scene: 'console-money-refunded-outside',
        caption: 'A refund made in Stripe’s Dashboard reaches Reach: the row and the totals agree.',
      },
      {
        scene: 'console-money-refunded-outside-more',
        caption:
          'More given back in Stripe than was left: the balance stops at zero, and the row says Reach paid the rest.',
      },
      {
        scene: 'console-workspace-balance-refunded-outside',
        caption:
          'Kettle & Crumb’s Balance tab: one entry of what the balance held. The rest was Reach’s.',
      },
      {
        scene: 'console-money-dispute-lost',
        caption: 'A dispute the bank won: the row says so, and the dispute fee Reach paid Stripe.',
      },
      {
        scene: 'console-workspace-money-refund-failed',
        caption:
          'A refund that went, then failed: the money is back in the balance, and the row offers it again.',
      },
    ],
  },
  {
    key: 'staff-give-money-back',
    title: 'Staff give money back',
    steps: [
      {
        scene: 'console-workspace-money',
        caption:
          'Kettle & Crumb is leaving Reach; Priya asks for what is left. Its Money tab offers it.',
      },
      {
        scene: 'console-money-refund-open',
        caption: 'The sheet opens on the most that can go back: what is left of the balance.',
      },
      {
        scene: 'console-money-refund-no-reason',
        caption: 'Rosa presses Refund before saying why: a refund can’t be undone, so it asks.',
      },
      {
        scene: 'console-money-refund-part',
        caption: 'Rosa says why. It names Priya’s card, the balance after and Stripe’s fee.',
      },
      {
        scene: 'console-workspace-money-after',
        caption: 'Done: the row says when and who, and nothing is left to give back.',
      },
      {
        scene: 'console-workspace-balance-refunded',
        caption: 'The Balance tab: the refund is an entry, and nothing is left.',
      },
    ],
  },
  {
    key: 'staff-refund-goes-wrong',
    title: 'A refund that can’t go',
    steps: [
      {
        scene: 'console-money-refund-too-much',
        caption: 'More than is left: the sheet says the most, and its button offers just that.',
      },
      {
        scene: 'console-money-refund-refused',
        caption: 'Stripe already gave it back: nothing changed here, and the sheet only closes.',
      },
      {
        scene: 'console-money-refund-disputed',
        caption: 'The bank is disputing it: answer in Stripe, and the sheet only closes.',
      },
      {
        scene: 'console-money-refund-unavailable',
        caption:
          'Stripe didn’t answer: Reach can’t tell yet, and trying again names the same amount.',
      },
      {
        scene: 'console-money-refund-waiting',
        caption:
          'After Close, the row waits on Stripe and offers only that same press, never a new refund.',
      },
      {
        scene: 'console-money-not-owner',
        caption: 'Staff who aren’t Owners see the money, and why no row offers a refund.',
      },
    ],
  },
];
