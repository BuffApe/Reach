import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { domain } from './domain-contract.ts';

const CLOSED = 'Other packages ask through `useAction`; machines and the AI do not reach it';

const params = z.object({ id: zId });

/**
 * Keeping Google Workspace, Microsoft 365 or Zoho for some inboxes (C-117): the provider passes on,
 * server to server, only the addresses she brings to Reach and the test address; every other address
 * stays at the provider. Nothing at the domain's records changes.
 */
export const keepProvider = route({
  method: 'POST',
  path: '/v1/ext/channels/domains/:id/split',
  params,
  body: z.object({
    /** The addresses that stay at the provider, by the part before the @ (`maya` or `maya@`). */
    kept: z.array(z.string().trim().min(1).max(64)).max(200),
  }),
  response: z.object({ domain }),
  name: 'keep_provider',
  action: { risk: 'low' },
  description:
    "Ask for the steps to keep her mail provider (Google Workspace, Microsoft 365 or Zoho Mail) for some inboxes: the addresses she brings to Reach are passed on by the provider server to server, every other address stays at the provider, and nothing at her domain's records changes. Answers the host and the one thing to paste (a pattern, or a list for Zoho) that name only the addresses that come here and the test address. The addresses that stay at the provider are kept, so Reach never claims them. Refused for a domain whose mail is not at one of those three providers, with nothing to bring here, or once mail comes in to Reach on it. Asking again starts the steps over.",
  closedBecause:
    'Where a domain’s mail lands is the Owner’s own decision; machines and the AI never make it',
});

export const testSplit = route({
  method: 'POST',
  path: '/v1/ext/channels/domains/:id/split/test',
  params,
  body: z.object({}),
  response: z.object({ domain }),
  name: 'test_split',
  description:
    "Send a test mail to the test address the route names, an address nobody has, so only the route can bring it to Reach. It goes through Reach's own sending and only once the domain is ready for sending. The domain then says where it stands: out, arrived, sent back by the provider, or nothing within the hour. Use it after the route is whole, and again after a fix.",
  closedBecause:
    'A real email goes out; it goes through the sending gate, which machines and the AI never skip',
});

export const freeSplit = route({
  method: 'POST',
  path: '/v1/ext/channels/domains/:id/split/freed',
  params,
  body: z.object({}),
  response: z.object({ domain }),
  name: 'free_split',
  action: { risk: 'low' },
  description:
    'Say that the addresses she brings to Reach are freed up at the provider (removed there as inboxes, groups or aliases), so their mail now comes here. Refused until the test mail came through, so no address is freed before the route works.',
  closedBecause: CLOSED,
});

export const undoSplit = route({
  method: 'POST',
  path: '/v1/ext/channels/domains/:id/split/undo',
  params,
  body: z.object({}),
  response: z.object({ domain }),
  name: 'undo_split',
  action: { risk: 'low' },
  description:
    'Set keeping the provider back to not set up: she has put the addresses back and removed the route at the provider (or never freed them), so all mail stays there. Forgets the route and the addresses kept; nothing at her domain changes.',
  closedBecause: CLOSED,
});
