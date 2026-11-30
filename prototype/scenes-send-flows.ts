// Journey 2's flows, "Maya tells her beta users something": the steps from typing it to sent,
// and the ways it cannot go. The scenes they name are in scenes-send.ts.
export const sendFlows = [
  {
    key: 'tell-your-beta-users',
    title: 'Maya tells her beta users something',
    steps: [
      {
        scene: 'send-entry-typed',
        caption:
          'She types what she wants to tell people, pastes a note, and sees what drafting costs.',
      },
      {
        scene: 'update-draft-and-audience',
        caption: 'Who gets it, the line and the time each open; the AI drafts it.',
      },
      {
        scene: 'update-card-cost-and-checks',
        caption: 'The real email first, then who, the money from her balance and every check.',
      },
      {
        scene: 'schedule-send-and-undo',
        caption: 'Scheduled; she can undo or edit until each person has it.',
      },
      { scene: 'update-card-sent', caption: 'It went out: what was charged, what is left.' },
    ],
  },
  {
    key: 'update-goes-wrong',
    title: 'When the update cannot go',
    steps: [
      { scene: 'update-card-blocked', caption: 'A check blocks it, and says how to fix it.' },
      {
        scene: 'update-card-too-many',
        caption: 'Too many have not agreed: the rule, and a button that asks.',
      },
      {
        scene: 'update-card-short',
        caption: 'The balance, the cost and the shortfall, with the smallest top-up.',
      },
      {
        scene: 'update-card-down',
        caption: 'The provider is down: it retries for a day and never sends twice.',
      },
      {
        scene: 'update-card-held',
        caption: 'Held whole for balance: after she adds money it waits for her to send it.',
      },
    ],
  },
];
