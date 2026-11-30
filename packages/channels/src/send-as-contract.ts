import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { line } from './contract.ts';
import { ENDED_HOWS } from './vocabulary.ts';

const CLOSED = 'Other packages ask through `useAction`; machines and the AI do not reach it';

/** One yes to send as someone (C-113). */
export const grant = z.object({
  id: zId,
  lineId: zId,
  /** The member allowed, and who said yes (the address's owner). */
  memberId: zId,
  grantedBy: zId,
  startsAt: z.iso.datetime(),
  /** When it ends by itself; null until the owner turns it off. */
  endsAt: z.iso.datetime().nullable(),
  /** When it ended, and how; null while it stands. */
  endedAt: z.iso.datetime().nullable(),
  endedHow: z.enum(ENDED_HOWS).nullable(),
});

/** An email a teammate sent as the owner of the address. */
export const use = z.object({
  id: zId,
  memberId: zId,
  peer: z.string(),
  subject: z.string(),
  at: z.iso.datetime(),
});

export const listSendAs = route({
  method: 'GET',
  path: '/v1/ext/channels/lines/:id/send-as',
  params: z.object({ id: zId }),
  response: z.object({ grants: z.array(grant), uses: z.array(use) }),
  name: 'list_send_as',
  audit: 'sensitive-read',
  description:
    "List who may send as the owner of a line's address and who did: every yes, newest first, with when it ends or ended and how, and the emails sent with them. A yes whose time has come, or whose member has left the team, is ended first. Use it to show the owner who may send as them.",
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const grantSendAs = route({
  method: 'POST',
  path: '/v1/ext/channels/lines/:id/send-as',
  params: z.object({ id: zId }),
  body: z.object({
    memberId: zId,
    /** When it ends by itself, in the future; null until the owner turns it off. */
    until: z.iso.datetime().nullable(),
  }),
  response: z.object({ grant: grant }),
  name: 'grant_send_as',
  action: { risk: 'high' },
  description:
    "Let a member of the team send as the owner from the owner's own address, until a time or until it is turned off. Only the address's owner may, and only on their own address. The member's replies then go from the owner's address with the owner's name. Another yes to the same member replaces the one that stands. Every yes is recorded in the audit.",
  closedBecause:
    "Letting someone send as another person is the owner's own yes; machines and the AI never give it",
});

export const takeBackSendAs = route({
  method: 'POST',
  path: '/v1/ext/channels/lines/:id/send-as/:grantId/take-back',
  params: z.object({ id: zId, grantId: zId }),
  body: z.object({}),
  response: z.object({ grant: grant }),
  name: 'take_back_send_as',
  action: { risk: 'low' },
  description:
    "End a yes to send as the owner now. Only the address's owner may. Taking back one already ended changes nothing. Use it when the owner taps Take back.",
  closedBecause: CLOSED,
});

export const giveAddress = route({
  method: 'POST',
  path: '/v1/ext/channels/members/:userId/address',
  params: z.object({ userId: zId }),
  body: z.object({}),
  response: z.object({ line }),
  name: 'give_address',
  action: { risk: 'low' },
  description:
    "Give a member of the team an address of their own on the team's ready domain: their first name before the @, found from their email. They own it. Giving one a member already has returns it. Refused while no domain is ready. Only the Owner may. Use it when the Owner offers a teammate their address.",
  carries: ['contact'],
  closedBecause: CLOSED,
});
