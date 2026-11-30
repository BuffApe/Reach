import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { WAITLIST_REASONS } from './waitlist-rank.ts';

const CLOSED = 'The workspace manages its waitlist in the app. Visitors use links given to them.';
const slug = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,100}$/) });
const token = z.uuid();
const iso = z.iso.datetime();
const ok = z.object({ ok: z.literal(true) });
const publicPage = z.object({
  business: z.string(),
  product: z.string(),
  pitch: z.string(),
  reward: z.string(),
  moveByFriends: z.boolean(),
  url: z.string(),
});
const milestone = z.object({ passed: z.number(), at: iso, next: z.number().nullable() });
const position = z
  .object({ place: z.number(), friends: z.number(), moved: z.number(), url: z.string() })
  .nullable();
const visitor = publicPage.extend({
  state: z.enum([
    'open',
    'friend',
    'sent',
    'already',
    'confirmed',
    'full',
    'closed',
    'left',
    'confirm',
    'leave',
    'invite',
    'expired',
    'accepted',
  ]),
  position,
});
const entry = z.object({
  id: zId,
  email: z.string(),
  place: z.number(),
  friends: z.number(),
  reason: z.enum(WAITLIST_REASONS).nullable(),
});
const counts = z.object({ throwaway: z.number(), device: z.number(), burst: z.number() });

export const getWaitlist = route({
  method: 'GET',
  path: '/v1/ext/flows/waitlist',
  name: 'get_waitlist',
  response: publicPage.extend({
    state: z.enum(['ready', 'on', 'off']),
    capAt250: z.boolean(),
    confirmed: z.number(),
    pending: z.number(),
    waiting: z.number(),
    flagged: counts,
    top: z.array(entry),
    promises: z.array(z.object({ reward: z.string(), count: z.number() })),
    version: z.number(),
    lineVersion: z.string(),
    milestone: milestone.nullable(),
    paused: z.boolean(),
    balanceCents: z.number().nullable(),
    confirmationsWaiting: z.number(),
    line: z.string().nullable(),
    sendingInvites: z.boolean(),
    lastInvite: z.object({ count: z.number(), until: iso }).nullable(),
    confirmation: z.object({ subject: z.string(), body: z.string() }),
    invite: z.object({ subject: z.string(), body: z.string() }),
  }),
  carries: ['contact', 'content'],
  audit: 'sensitive-read',
  closedBecause: CLOSED,
  description: 'Read the workspace waitlist, referral ranks, reward promises and sending status.',
});

export const setWaitlist = route({
  method: 'POST',
  path: '/v1/ext/flows/waitlist/state',
  name: 'set_waitlist',
  action: { risk: 'low' },
  body: z.object({ open: z.boolean(), moveByFriends: z.boolean(), capAt250: z.boolean() }),
  response: ok,
  closedBecause: CLOSED,
  description: 'Open or close the public waitlist and choose how the line moves and when it fills.',
});

export const saveWaitlistReward = route({
  method: 'POST',
  path: '/v1/ext/flows/waitlist/reward',
  name: 'save_waitlist_reward',
  action: { risk: 'low' },
  body: z.object({
    reward: z.string().trim().max(1000),
    version: z.number().int().nonnegative().optional(),
  }),
  response: z.object({ changed: z.boolean(), count: z.number(), version: z.number() }),
  closedBecause: CLOSED,
  description: 'Save the owner’s reward after acknowledging existing promises.',
});

export const inviteWaitlist = route({
  method: 'POST',
  path: '/v1/ext/flows/waitlist/invite',
  name: 'invite_waitlist',
  action: { risk: 'high' },
  body: z.object({
    count: z.number().int().positive(),
    lineVersion: z.string().length(64),
  }),
  response: ok,
  closedBecause: CLOSED,
  description: 'Queue one seven-day invite for each of the first confirmed people in the line.',
});

const PUBLIC = { access: 'public', closedBecause: CLOSED } as const;
const WRITE = { ...PUBLIC, limit: { tries: 8, seconds: 60 }, noReplay: true } as const;

export const openWaitlist = route({
  method: 'GET',
  path: '/v1/ext/flows/join/:slug',
  name: 'open_waitlist',
  params: slug,
  query: z.object({
    ref: token.optional(),
    key: token.optional(),
    invite: token.optional(),
    leave: token.optional(),
    again: z.literal('1').optional(),
  }),
  response: visitor,
  ...PUBLIC,
  limit: { tries: 60, seconds: 60 },
  description: 'Read a public waitlist or the place that belongs to an emailed link.',
});

export const joinWaitlist = route({
  method: 'POST',
  path: '/v1/ext/flows/join/:slug',
  name: 'join_waitlist',
  params: slug,
  body: z.object({
    email: z.string().trim().max(320).pipe(z.email()),
    ref: token.optional(),
    device: token.optional(),
    company: z.string().max(200).optional(),
  }),
  response: z.object({ state: visitor.shape.state, receipt: token.nullable() }),
  ...WRITE,
  carries: ['contact'],
  description: 'Request confirmation for an email address.',
});

export const changeWaitlistVisit = route({
  method: 'POST',
  path: '/v1/ext/flows/join/:slug/visit',
  name: 'change_waitlist_visit',
  params: slug,
  body: z.object({ key: token, action: z.enum(['confirm', 'leave', 'resend', 'accept']) }),
  response: visitor,
  ...WRITE,
  description: 'Confirm, leave, resend once, or sign up with a seven-day invite.',
});
