import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import {
  ADDRESS_MAX,
  CHANNELS,
  CHECKS,
  CONTENT_TYPES,
  MAX_LIMIT,
  MAX_PEOPLE,
  REASONS,
  RESULTS,
  ZONE_FROMS,
} from './vocabulary.ts';

// The owner's own screens use these too (C-068): the flows, their steps, and the recipes.
export * from './flow-contract.ts';
export * from './playbook-contract.ts';
export * from './recipe-contract.ts';
export * from './recipe-vocabulary.ts';
export * from './send-contract.ts';
export * from './starter-contract.ts';
export * from './waiting-contract.ts';

/** Who may call the gate: the packages that send, as the signed-in member; never a machine or the AI. */
export const CLOSED =
  'Sending packages ask the gate before anything goes; machines and the AI cannot call it';

/** What one check said about one person: the result, the reason as a code, and the reason in plain words. */
export const checkRow = z.object({
  check: z.enum(CHECKS),
  result: z.enum(RESULTS),
  reason: z.enum(REASONS),
  /** The reason as a sentence, in the language of the call. */
  text: z.string(),
});

/** What the gate says for one person, and each check that led to it. */
export const decisionRow = z.object({
  person: zId,
  result: z.enum(RESULTS),
  /** The check that decided it: the first that held or skipped, else the last. */
  check: z.enum(CHECKS),
  reason: z.enum(REASONS),
  text: z.string(),
  /** When a held send may go: the next 8 am in their zone; empty when it is not held for the time. */
  until: z.iso.datetime().nullable(),
  /** Their time zone and where it came from; empty when they are not known. */
  zone: z.object({ name: z.string(), from: z.enum(ZONE_FROMS) }).nullable(),
  checks: z.array(checkRow),
});

/** What the message costs: the most it can take, what the balance is, and whether it is short. */
export const costRow = z.object({
  /** Whether the balance counts it; false without `reach` or for a free channel. */
  metered: z.boolean(),
  emails: z.number().int().nonnegative(),
  /** The most it can take from the balance, in cents; never less than what is taken. */
  atMostCents: z.number().int().nonnegative(),
  balanceCents: z.number().int().nullable(),
  /** Whether that much is held from the balance while the message waits. */
  held: z.boolean(),
  /** How far the balance is from covering it; zero when it covers it. */
  shortCents: z.number().int().nonnegative(),
  /** Why it is held, or what it costs, as a sentence in the language of the call. */
  text: z.string(),
});

export const gateCheck = route({
  method: 'POST',
  path: '/v1/ext/flows/gate/check',
  body: z.object({
    message: z.object({
      /** What the sending part calls this message; the decisions are kept under it. */
      ref: z.string().trim().min(1).max(200),
      channel: z.enum(CHANNELS),
      /** One of her topics' keys when the message is about one; none for a reply or a transactional message. */
      topic: z.string().trim().min(1).max(64).optional(),
      /** The flow that sends it marks a receipt, a sign-in code or a password reset as transactional. */
      transactional: z.boolean().default(false),
      contentType: z.enum(CONTENT_TYPES).optional(),
      /** An email's subject line: the spam check reads it with the words. */
      subject: z.string().max(998).optional(),
      body: z.string().max(200_000),
      /** The link an email's unsubscribe goes to; it must be in the body. */
      unsubscribeLink: z.string().trim().max(2000).optional(),
    }),
    people: z.array(zId).min(1).max(MAX_PEOPLE),
    /** When it would go, to check quiet hours against; now when empty (a scheduled send gives its time). */
    at: z.iso.datetime().optional(),
    /** A real or scheduled send, not a look: the most it can cost is held from the balance until it goes. */
    hold: z.boolean().default(false),
    /** Every person is the owner's own address: the first of those cost nothing. */
    toSelf: z.boolean().default(false),
    /** The most marketing emails one person gets in a week: the owner's setting, which she may raise or lower. */
    weeklyLimit: z.number().int().min(1).max(MAX_LIMIT).optional(),
  }),
  response: z.object({
    kind: z.enum(['marketing', 'transactional']),
    /** The postal address that ends every email, as the owner saved it; empty until she has. */
    postalAddress: z.string().nullable(),
    /** A message marked transactional that is about a marketing content type, so it is checked as marketing. */
    treatedAsMarketing: z.boolean(),
    send: z.number().int().nonnegative(),
    skip: z.number().int().nonnegative(),
    hold: z.number().int().nonnegative(),
    people: z.array(decisionRow),
    /** What it costs and why it waits; empty when nobody is left to send to. */
    cost: costRow.nullable(),
  }),
  name: 'gate_check',
  action: { risk: 'low' },
  description:
    "Check a message before it goes, for each person it is for: consent for the channel (email or text) and the topic, quiet hours (9 pm to 8 am where the person is, a later send waits for 8 am), the unsubscribe link in an email or the STOP line in a text, and what it costs. A marketing email is also checked for fatigue (a person who already got the weekly limit of emails, 5 by default, or the workspace’s saved limit, with weeklyLimit allowed to tighten it, is skipped this time), for spam signals in the subject and words (capital letters, !!, phrases like free money, link shorteners: the email waits until they are fixed) and for the business's postal address (the email waits until the owner saves it; the answer carries it for the footer). Every email costs the same, about $0.0001, added to one running total for the account, and a cent leaves the balance each time the total reaches one; the answer says the most it can take before it is spent. A message that costs more than the balance is held whole, at $0.00 every message waits, and the answer says why. Answers send, skip or hold for each person with the reason in plain words, and keeps each decision. With hold set, the most it can cost is held from the balance until it goes. Without contacts nothing can be checked, so everyone is held. Use it before every send, on any channel, by any way.",
  carries: ['contact'],
  closedBecause: CLOSED,
});

/** A held message has gone: take what it cost and give the rest back. */
export const gateSettle = route({
  method: 'POST',
  path: '/v1/ext/flows/gate/settle',
  body: z.object({
    /** The same reference the message was checked under, with `hold` set. */
    ref: z.string().trim().min(1).max(200),
    /** Who it really went to; nobody gives the whole hold back. */
    people: z.array(zId).max(MAX_PEOPLE),
  }),
  response: z.object({
    /** False when `reach` would not settle yet: the hold stays and the call can be made again. */
    settled: z.boolean(),
    emails: z.number().int().nonnegative(),
    takenCents: z.number().int().nonnegative(),
    balanceCents: z.number().int().nullable(),
  }),
  name: 'gate_settle',
  action: { risk: 'high' },
  description:
    "Settle a message that was checked with hold set: take what it really cost from the hold and give the rest back. Its emails join the account's one running total, and a cent leaves the balance each time the total reaches one. Nobody sent gives the whole hold back. Settling again changes nothing. Answers 404 for a message that was never checked with hold set.",
  carries: ['contact'],
  closedBecause: CLOSED,
});

/** The business's postal address: one for the workspace, as the owner typed it. */
export const postal = z.object({
  /** As typed, line breaks kept; empty until the owner saves it. */
  address: z.string().nullable(),
});

export const getPostalAddress = route({
  method: 'GET',
  path: '/v1/ext/flows/postal-address',
  response: postal,
  name: 'get_postal_address',
  description:
    "Read the business's postal address, which the law asks for at the bottom of every marketing email. It is empty until the owner saves it, and until then marketing email waits. Use it to see whether the address has been given.",
  mcp: true,
});

export const setPostalAddress = route({
  method: 'PUT',
  path: '/v1/ext/flows/postal-address',
  body: z.object({
    /** A street address, a PO box or a mailbox service; line breaks are kept. */
    address: z.string().trim().min(1).max(ADDRESS_MAX),
  }),
  response: postal,
  name: 'set_postal_address',
  action: { risk: 'low' },
  description:
    "Save the business's postal address, replacing the one before. It goes at the bottom of every email, and a marketing email waits until it is saved. Use it when the owner gives the address the business sends from.",
  closedBecause: 'Only the workspace owner saves the business address in the app',
});
