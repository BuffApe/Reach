import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';

/** What Reach understood about the business (C-002). Every value may be changed by the person. */
export const siteProfile = z.object({
  businessName: z.string(),
  line: z.string(),
  tone: z.string(),
  questions: z.array(z.string()),
  source: z.enum(['website', 'questions']),
  edited: z.boolean(),
  /** What reading the website cost, in cents with the 20% added; drawn from the starter credit. */
  readCostCents: z.number().int(),
});

/** The short questions, for no website or one that can't be read: its name first (C-108). */
export const answers = z.object({
  name: z.string().trim().min(1).max(120),
  what: z.string().trim().min(1).max(300),
  who: z.string().trim().min(1).max(300),
  voice: z.string().trim().max(200).default(''),
});

/** The fields a person changes on the understanding card; only those sent change. */
export const profileEdit = z.object({
  businessName: z.string().trim().min(1).max(120).optional(),
  line: z.string().trim().min(1).max(300).optional(),
  tone: z.string().trim().min(1).max(120).optional(),
});

export const getSite = route({
  method: 'GET',
  path: '/v1/ext/reach/site',
  response: z.object({ profile: siteProfile.nullable() }),
  name: 'get_site',
  // A flow her product starts fills `{product}` and names the sender (C-135).
  flow: true,
  description:
    "Read what Reach understood about the workspace's business: name, one line, tone and common questions, or null before a read. Use it to show the understanding card or to brief the AI about the business.",
  audit: 'sensitive-read',
  carries: ['content'],
  closedBecause: "A member's own screen; other packages ask through `reach.get_site`",
});

/**
 * The website read, after the app's guarded fetch has extracted the text (a business's website can
 * be any address, and an extension may call only the hosts in its grant, so the fetch is not here).
 */
export const readSite = route({
  method: 'POST',
  path: '/v1/ext/reach/site/read',
  body: z.object({ text: z.string().trim().min(1).max(40_000) }),
  response: z.discriminatedUnion('status', [
    z.object({ status: z.literal('read'), profile: siteProfile }),
    z.object({ status: z.literal('unreadable') }),
  ]),
  name: 'read_site',
  description:
    "Understand a business from the text of its website: the AI reads it and the workspace's profile is saved (name, one line, tone, common questions), charged to the starter credit. Answers unreadable, with nothing charged, when the AI cannot make sense of it.",
  carries: ['content'],
  closedBecause: "The app's website read hands its extracted text here, for a signed-in member",
});

export const saveAnswers = route({
  method: 'POST',
  path: '/v1/ext/reach/site/answers',
  body: answers,
  response: z.object({ profile: siteProfile }),
  name: 'save_answers',
  description:
    "Make the workspace's profile from short answers (its name, what it is, who it is for, how it sounds), when there is no website or it cannot be read. No AI and no charge.",
  carries: ['content'],
  closedBecause: "A member's own setup answers",
});

export const editSite = route({
  method: 'PATCH',
  path: '/v1/ext/reach/site',
  body: profileEdit,
  response: z.object({ profile: siteProfile }),
  name: 'edit_site',
  description:
    "Change the name, the one line or the tone of the workspace's profile; only the fields sent change, and the profile is marked edited. Use it when the person fixes a word on the understanding card.",
  carries: ['content'],
  closedBecause: "A member's own edit of their business's profile",
});

/**
 * What the site read gave moves into `knowledge` as its first documents (C-030), once. The brain's
 * first open asks for it, so a workspace set up before this change gets its documents then.
 */
export const moveSite = route({
  method: 'POST',
  path: '/v1/ext/reach/site/knowledge',
  body: z.object({}),
  response: z.object({ moved: z.boolean() }),
  name: 'move_site',
  description:
    'Move what Reach understood about the business (its name and line, its tone and, from a website, the questions people ask) into the knowledge the AI draws on, as its first documents, once. Answers whether they moved just now: false when they already had, when nothing was understood yet, or when there is no knowledge to move them to. Use it when the brain first opens.',
  carries: ['content'],
  closedBecause: "A member's own screen asks for it when the brain opens",
});

/**
 * The welcome email Reach wrote for her to send herself (C-004). `draft` is the body without the
 * footer, which is the line "Sent with BuffApe Reach" in `footer`, always on (Q12). `to` is her own
 * address, the only place it goes (Q7). `sentAt` is set once it was sent.
 */
export const firstEmail = z.object({
  subject: z.string(),
  draft: z.string(),
  footer: z.string(),
  to: z.string(),
  /** What this send costs, in cents: nothing, the first email to herself is free (Q1). */
  costCents: z.number().int(),
  sentAt: z.iso.datetime().nullable(),
  /**
   * Where the send is (C-107): null before it was sent, `sent` once it left, and `delivered` only
   * when the message's row says a provider reported delivery. SMTP never does, so it stays `sent`.
   */
  delivery: z.enum(['sent', 'delivered']).nullable(),
});

export const getFirstEmail = route({
  method: 'GET',
  path: '/v1/ext/reach/first-email',
  response: z.object({ firstEmail: firstEmail.nullable() }),
  name: 'get_first_email',
  description:
    "Read the welcome email Reach drafted for the workspace to send to its owner's own address, with its footer and cost, or null before one is drafted. Use it to show the card and whether it was sent.",
  audit: 'sensitive-read',
  carries: ['content', 'contact'],
  closedBecause: "A member's own setup screen",
});

export const draftFirstEmail = route({
  method: 'POST',
  path: '/v1/ext/reach/first-email/draft',
  body: z.object({}),
  response: z.object({ firstEmail }),
  name: 'draft_first_email',
  description:
    "Write the workspace's welcome email from what Reach understood about its business, in the business's tone, or answer the draft already written. Nothing is sent. Answers 404 before the business is understood.",
  carries: ['content', 'contact'],
  closedBecause: "A member's own setup step",
});

export const sendFirstEmail = route({
  method: 'POST',
  path: '/v1/ext/reach/first-email/send',
  body: z.object({}),
  response: z.object({ status: z.enum(['sent', 'failed']), firstEmail }),
  name: 'send_first_email',
  description:
    "Send the drafted welcome email to the caller's own address only, from the shared Reach domain with the business name as the sender's name and the caller as the reply address. Needs no balance. Answers failed, and can be tried again, when it did not go through.",
  carries: ['content', 'contact'],
  closedBecause: "A member's own first send, to their own address; it never takes another address",
});

/**
 * What home shows: what is done, and the one next step. Computed from what exists (the site read,
 * the first email sent, people in, her own domain) through what other packages offer by key, so a
 * step that needs a package that isn't there is left out. `next` is null when nothing is left to offer.
 */
export const setupNext = route({
  method: 'GET',
  path: '/v1/ext/reach/setup/next',
  response: z.object({
    siteRead: z.boolean(),
    emailSent: z.boolean(),
    /** How many people are in; zero when nobody is or when nobody can be yet. */
    peopleCount: z.number().int(),
    /**
     * Her own address on the shared Reach domain only ("none"), her own domain ("ready"), or her
     * domain needing new records because the email service changed ("again", C-139), or, on a server
     * that sends only from its own address, the server's address with her name ("server", C-144).
     */
    domain: z.enum(['none', 'ready', 'again', 'server']),
    /**
     * `domain-server`: on such a server, the page that says where her mail goes from, until she has
     * seen it (named a domain there); after it nothing is left here (C-144).
     */
    next: z
      .enum(['website', 'first-email', 'people', 'domain', 'domain-again', 'domain-server'])
      .nullable(),
    /**
     * What `flows` offers Home to say about sending (C-016), asked by key: sending is paused for bounces or spam marks,
     * or an update could not go out because the provider stayed down for a day. The update to open is named. None when
     * `flows` is not there or has nothing to say.
     */
    tile: z
      .discriminatedUnion('kind', [
        z.object({ kind: z.enum(['paused', 'gaveUp']), updateId: zId }),
        // Reach's team paused the workspace's sending (C-130): only they lift it, so Home says where to write.
        z.object({ kind: z.literal('paused-by-reach'), support: z.string() }),
      ])
      .nullable()
      .default(null),
  }),
  name: 'setup_next',
  description:
    "Read what is done in the workspace's setup (website read, first email sent, people in, own domain ready) and the one next step to offer, or none when nothing is left that works yet, and the tile `flows` offers Home when sending is paused or an update could not go out. Use it to show home or to tell the person what to do next.",
  closedBecause: "A member's own home screen; other packages ask through `reach.setup_next`",
});

// The prepaid balance's routes (C-012), kept in their own file; the app and the console import them from here.
export * from './balance-contract.ts';
export * from './money-contract.ts';
// The services Reach depends on, for the console's Overview (C-131).
export * from './providers-contract.ts';
export * from './refund-contract.ts';
// Where a workspace writes to Reach's team, and the console's sending health with Pause and Resume (C-130).
export * from './sending-contract.ts';
export * from './support-contract.ts';
// What the console's Workspaces list and page ask of reach (C-128).
export * from './workspaces-contract.ts';
