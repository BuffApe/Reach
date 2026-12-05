import { cursorQuery, page, route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { line } from './line-contract.ts';
import { splitting } from './split-schema.ts';
import {
  DOMAIN_STATES,
  EMAIL_SERVICES,
  PURPOSES,
  RECEIVE_WAYS,
  RECORD_PURPOSES,
  RECORD_TYPES,
} from './vocabulary.ts';

const CLOSED = 'Other packages ask through `useAction`; machines and the AI do not reach it';

const record = z.object({
  id: zId,
  /** What it is for: the app says it in plain words. */
  purpose: z.enum(RECORD_PURPOSES),
  type: z.enum(RECORD_TYPES),
  /** What to paste: its name and its value, exactly. */
  name: z.string(),
  /** Null when it is her provider's own (a mail server's SPF): Reach only looks that it is there. */
  value: z.string().nullable(),
  state: z.enum(DOMAIN_STATES),
});

/** Where mail to the domain comes in (C-101): asked for, and where it stands. */
const receiving = z.object({
  way: z.enum(RECEIVE_WAYS),
  /** Where mail comes in: the domain, or the subdomain. The record is an MX at this name. */
  host: z.string(),
  /** Where the receiving record stands: not seen yet, right (mail comes in), or wrong after an hour. */
  state: z.enum(DOMAIN_STATES),
  /** Whether a check has looked for it since it was asked for: tells "shown" from "not seen yet". */
  checked: z.boolean(),
  record,
  /** What the last check found at the host instead of it or beside it, by host; null when nothing. */
  found: z.string().nullable(),
  /** The provider's mail records she replaced, kept to put back: real DNS no longer has them. */
  undo: z.array(record),
  /** Who got the mail before, by name, when the undo's records are a provider Reach knows. */
  provider: z.string().nullable(),
});

/** What a service that sends only from its own address sends from (C-139): its name and that address, when known. */
const serverSender = z.object({ name: z.string().nullable(), address: z.string().nullable() });

export const domain = z.object({
  id: zId,
  name: z.string(),
  /** Whether the domain is ready for sending: its records for sending, not receiving's. */
  status: z.enum(DOMAIN_STATES),
  /** The email service the records came from: Amazon SES, or a mail server that gives none. */
  service: z.enum(EMAIL_SERVICES),
  /** Mail to an address nobody made lands in Shared when on (C-101); otherwise it is sent back. */
  catchAll: z.boolean(),
  /** When it was last checked; null before the first check. */
  checkedAt: z.iso.datetime().nullable(),
  /** When the sending records last passed; null when the domain has never passed. */
  lastReadyAt: z.iso.datetime().nullable(),
  /**
   * The email service changed (C-139), so its records are asked for again: a Check takes the new
   * ones. Until they are found her addresses on it hold, as a domain that stopped passing does.
   */
  again: z.boolean(),
  /**
   * The service in use sends only from its own address (Resend, or a mail server), never hers: its
   * name and that address, when known. Null with Amazon SES, which sends as her domain once ready.
   */
  server: serverSender.nullable(),
  /** The records for sending, in the order the service gave them. */
  records: z.array(record),
  /** Mail coming in (C-101); null until it is asked for, and always for a mail server that keeps its own mail. */
  receive: receiving.nullable(),
  /** Keeping her provider for some inboxes (C-117); null until the steps are asked for. */
  split: splitting.nullable(),
});

export const addDomain = route({
  method: 'POST',
  path: '/v1/ext/channels/domains',
  body: z.object({ name: z.string().trim().min(1).max(320) }),
  response: z.object({ domain }),
  name: 'add_domain',
  action: { risk: 'low' },
  description:
    'Name a domain the business wants to send from (a name, or an address on it). The email service in use sets it up and gives the records to add where it is managed, each with what it is for, all not seen yet; a mail server that gives none is asked only for SPF and DMARC. Naming a domain already added returns it. Use it once for each domain.',
  closedBecause: CLOSED,
});

export const listDomains = route({
  method: 'GET',
  path: '/v1/ext/channels/domains',
  query: cursorQuery,
  response: page(domain),
  name: 'list_domains',
  flow: true,
  description:
    "List the account's domains, newest first, a page at a time with a cursor, each with its records and where it stands: not seen yet, ready or one record wrong. Use it to show a domain's progress or to know whether the business can send from its own address.",
  closedBecause: CLOSED,
});

export const sendingFrom = route({
  method: 'GET',
  path: '/v1/ext/channels/sending-from',
  response: z.object({ server: serverSender.nullable() }),
  name: 'sending_from',
  description:
    "Say whether the email service in use sends only from its own address (Resend, or a mail server), with its name and that address when known, or null with Amazon SES, which sends from the business's own domain once it is ready. Use it to know, before any domain is named, whether her own address can be connected on this server.",
  closedBecause: CLOSED,
});

export const checkDomain = route({
  method: 'POST',
  path: '/v1/ext/channels/domains/:id/check',
  params: z.object({ id: zId }),
  body: z.object({}),
  response: z.object({ domain }),
  name: 'check_domain',
  action: { risk: 'low' },
  description:
    "Look for the domain's records now and ask the email service when it can say. A missing sending record on a previously ready domain is wrong immediately. A new domain gets an hour to publish a missing record, and a different value is wrong immediately.",
  closedBecause: CLOSED,
});

export const addAddress = route({
  method: 'POST',
  path: '/v1/ext/channels/domains/:id/addresses',
  params: z.object({ id: zId }),
  body: z.object({
    /** The part before the @: `hello`, `support`, her own name. */
    name: z.string().trim().min(1).max(64),
    purpose: z.enum(PURPOSES),
    /** The caller's own address (C-113): only they send from it, and whoever they allow. */
    own: z.boolean().default(false),
  }),
  response: z.object({ line }),
  name: 'add_address',
  action: { risk: 'low' },
  description:
    "Add an address on a ready domain (the part before the @ and what it is for) as an email line the caller owns; with `own`, it is the caller's own address, which only they send from, and whoever they allow. Refused while the domain is not ready. Use it for each address, such as hello or support.",
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const receiveHere = route({
  method: 'POST',
  path: '/v1/ext/channels/domains/:id/receive',
  params: z.object({ id: zId }),
  body: z.object({
    way: z.enum(RECEIVE_WAYS),
    /** For a subdomain, its first part: `help` for `help.her-domain`. One name the sending records do not use. */
    name: z.string().trim().max(63).optional(),
    /**
     * That she knows mail to the whole domain stops going to its present provider, whose records she
     * will replace. Without it a domain that gets mail elsewhere is refused and nothing changes.
     */
    replace: z.boolean().default(false),
  }),
  response: z.object({ domain }),
  name: 'receive_here',
  action: { risk: 'high' },
  description:
    "Ask for mail to come in to Reach: on the whole domain, or on a subdomain that is Reach's alone (every address's mail lands there; what a line sends still comes from the main domain, with a Reply-To on the subdomain). Answers the MX record to add, not seen yet. A whole domain that gets mail at a provider is refused until `replace` says she knows that mail stops going there; the provider's records, all of them, are then kept as the undo. A subdomain the sending records use (`mail`), or that is not one plain name, is refused. Only an email service that receives (Amazon SES) offers it. Asking again before mail comes in changes the way.",
  closedBecause:
    'Pointing a domain’s mail to Reach is the Owner’s own decision; machines and the AI never make it',
});

export const mailAt = route({
  method: 'GET',
  path: '/v1/ext/channels/domains/:id/mail',
  params: z.object({ id: zId }),
  response: z.object({
    mail: z
      .object({
        /** Who gets it, by name, or null when it is not a provider Reach knows. */
        provider: z.string().nullable(),
        /** Every mail record the domain has, each an MX value (`1 smtp.google.com`). */
        records: z.array(z.string()),
        /** True when these are the records kept as the undo, not what DNS shows now. */
        kept: z.boolean(),
      })
      .nullable(),
  }),
  name: 'mail_at',
  description:
    "Say where the domain's mail goes today, before anything changes: the provider and every mail record it has (older Google Workspace has five, Zoho three), or null when it gets none. After she has replaced them, the records kept as the undo. Use it to warn before mail leaves her provider.",
  closedBecause: CLOSED,
});

export const setCatchAll = route({
  method: 'POST',
  path: '/v1/ext/channels/domains/:id/catch-all',
  params: z.object({ id: zId }),
  body: z.object({ on: z.boolean() }),
  response: z.object({ domain }),
  name: 'set_catch_all',
  action: { risk: 'low' },
  description:
    'Turn "Catch everything else" on or off. On, mail to an address on the domain that nobody made lands in Shared; off, it is returned to the sender with a plain bounce. Off until the team turns it on.',
  closedBecause: CLOSED,
});
