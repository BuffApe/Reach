import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { MAX_TOPUP_CENTS, MIN_TOPUP_CENTS, WHATS } from './balance-words.ts';

/**
 * One line of the balance Reach's staff read: a credit adds, a draw spends, `free` costs nothing and
 * a refund is money given back to a card (C-129).
 */
export const balanceEntry = z.object({
  id: z.string(),
  kind: z.enum(['credit', 'draw', 'free', 'refund']),
  what: z.enum(WHATS),
  /** Always positive; the kind says which way it went. Zero for `free`. */
  cents: z.number().int(),
  at: z.iso.datetime(),
});

/** A workspace's own record: money given back to its card is money that left, so it reads as a draw. */
export const memberEntry = balanceEntry.extend({ kind: z.enum(['credit', 'draw', 'free']) });

// What the app offers to add and the least it takes, for the screen that asks.
export { MIN_TOPUP_CENTS, TOPUP_AMOUNTS } from './balance-words.ts';

const level = z.enum(['ok', 'low', 'zero']);
const id = zId;

export const getBalance = route({
  method: 'GET',
  path: '/v1/ext/reach/balance',
  response: z.object({
    balanceCents: z.number().int(),
    /** Fine, running low (a heads-up), or zero (a clear stop). */
    level,
    /** How many sends to her own address are still free; null before her first email went. */
    freeLeft: z.number().int().nullable(),
    /** The latest entries, newest first. */
    entries: z.array(memberEntry),
  }),
  name: 'get_balance',
  // A flow her product starts meters its sends (C-135).
  flow: true,
  description:
    "Read what is left of the workspace's prepaid balance in cents, whether it is fine, running low or at zero, how many sends to its own address are still free, and its latest credits and draws. A new workspace starts with a $2.00 credit.",
  closedBecause:
    "A member's own balance screen and chip; other packages ask through `reach.get_balance`",
});

/** Adding money: pick an amount, pay on the provider's own page, come back and confirm it. */
export const createTopup = route({
  method: 'POST',
  path: '/v1/ext/reach/balance/topups',
  body: z.object({
    amountCents: z.number().int().min(MIN_TOPUP_CENTS).max(MAX_TOPUP_CENTS),
    /** Where the provider sends her back: a path in the app, never another site. */
    returnPath: z
      .string()
      .regex(/^\/(?![/\\])[^\s]*$/)
      .max(200),
  }),
  response: z.discriminatedUnion('status', [
    z.object({ status: z.literal('started'), topupId: id, url: z.string() }),
    z.object({ status: z.literal('unavailable') }),
  ]),
  name: 'create_topup',
  description:
    "Start adding money to the workspace balance: an amount from $10 up, and the path in the app to come back to. Answers the address of the provider's own payment page to send the person to, or unavailable, with nothing charged, when payments are off.",
  closedBecause: "A member's own top-up; the payment itself is made on the provider's page",
});

export const checkTopup = route({
  method: 'POST',
  path: '/v1/ext/reach/balance/topups/:id/check',
  params: z.object({ id }),
  body: z.object({}),
  response: z.object({
    status: z.enum(['paid', 'failed', 'open']),
    /** What was added: the amount once it is paid, otherwise zero. */
    addedCents: z.number().int(),
    balanceCents: z.number().int(),
  }),
  name: 'check_topup',
  description:
    'Ask the payment provider how a top-up went and, once it is paid, add the money to the balance, exactly once however many times it is asked. Answers paid, failed or still open, with what was added and the balance now.',
  closedBecause: "A member's own top-up, asked when the provider's page sends them back",
});

/** What a package may ask the balance to hold money for. */
const reservable = z.enum(['update']);

const reserved = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('reserved'),
    reservationId: id,
    heldCents: z.number().int(),
    balanceCents: z.number().int(),
  }),
  z.object({
    status: z.literal('short'),
    balanceCents: z.number().int(),
    neededCents: z.number().int(),
  }),
]);

export const reserveBalance = route({
  method: 'POST',
  path: '/v1/ext/reach/balance/reserve',
  body: z.object({
    cents: z.number().int().min(0).max(10_000_000),
    what: reservable,
    /** A send to the caller's own address: free while the first ones last. */
    toSelf: z.boolean().default(false),
    /** The caller's own key for this hold; the same one answers the same hold. */
    reference: z.string().trim().min(1).max(100).optional(),
  }),
  response: reserved,
  name: 'reserve_balance',
  action: { risk: 'low' },
  flow: true,
  description:
    "Hold what something will cost before it goes, so the balance cannot be spent twice. Answers reserved, with the hold to settle, or short, with how much is missing and nothing held. A send to the caller's own address is free while the first ones last.",
  closedBecause: 'Other packages hold money by key before a send; the AI and machines never do',
});

export const settleBalance = route({
  method: 'POST',
  path: '/v1/ext/reach/balance/settle',
  body: z.object({
    reservationId: id,
    /** What it really cost, never more than was held; zero gives the whole hold back. */
    cents: z.number().int().min(0).max(10_000_000),
  }),
  response: z.object({ drawnCents: z.number().int(), balanceCents: z.number().int() }),
  name: 'settle_balance',
  action: { risk: 'high' },
  flow: true,
  description:
    'Settle a hold with what it really cost: the hold is given back and the cost drawn, never more than was held. Settling again answers the first settlement. Answers 404 for a hold the workspace does not have.',
  closedBecause:
    'Other packages settle a hold by key once a send is done; the AI and machines never do',
});

export const reverseBalance = route({
  method: 'POST',
  path: '/v1/ext/reach/balance/reverse',
  body: z.object({ entryId: id }),
  response: z.object({ balanceCents: z.number().int() }),
  name: 'reverse_balance',
  action: { risk: 'high' },
  description:
    'Take a draw back, for example a send that bounced and is not charged: the amount is credited once however many times it is asked. Answers 404 for a draw the workspace does not have.',
  closedBecause: 'Other packages reverse a draw by key; the AI and machines never do',
});

export const carryAiCost = route({
  method: 'POST',
  path: '/v1/ext/reach/balance/ai-cost',
  body: z.object({
    /** What one sort or draft cost, in millionths of a dollar: a fraction of a cent. */
    micros: z.number().int().min(1).max(1_000_000),
    /** The caller's own key for this cost (the row the AI wrote); the same one is counted once. */
    reference: z.string().trim().min(1).max(100),
  }),
  response: z.object({
    /** Whole cents this call drew: one each time the total reached a cent, else zero. */
    drawnCents: z.number().int(),
    /** What is carried toward the next cent, in millionths of a dollar. */
    carriedMicros: z.number().int(),
  }),
  name: 'carry_ai_cost',
  action: { risk: 'low' },
  description:
    "Add what one AI sort or draft cost, in millionths of a dollar, to the workspace's running total and draw one whole cent from the balance (a line of its own, for the AI) each time the total reaches a cent, keeping the rest for next time. Nothing is rounded up and nothing is drawn while the total is under a cent; a balance that cannot pay a cent draws nothing, never going below zero. The same reference is counted once. Answers the cents drawn and what is carried.",
  closedBecause: 'Other packages carry what the AI cost by key; the AI and machines never do',
});
